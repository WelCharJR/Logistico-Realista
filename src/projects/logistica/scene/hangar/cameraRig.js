import { cameraOffset, clampRadius, fitRadius, pxPerMeter } from "./zoomLimits.js";
import * as THREE from "three";
import { createFlight } from "../core/cameraFlight.js";
import { clampTarget, clampTilt } from "../../domain/mobile/gestures.js";

// Onde termina a chegada: a vista padrão (centro e distância `radius`). Vindo do pátio (start com
// ângulo), mantém o ângulo de quem chega: num prédio girado a descida não dá meia-volta.
export const arrivalTarget = (overview, radius, start = {}) => ({ x: overview.x, z: overview.z, radius, angle: start.angle ?? overview.angle });

// Cartão do lado direito no PC (largura + folga, px) e a partir de que largura de tela ele existe.
const CARD = { w: 372, wide: 900 };
const LABEL = 1; // metade da etiqueta da caixa achada (m), que também precisa caber
const BOX_NEAR = 1.7; // distância para ver a caixa de ferramentas de perto
const PAIR = { y: 0.8, radius: 2.9 }; // gaveteiro com o carrinho ao lado, quando a câmera ainda não estava nele

// Controles da câmera (giro, distância e alvo com metas suavizadas), voo até um ponto e
// enquadramento do galpão. Também liga os botões de zoom e o "voar até" do app.
export function createCameraRig(stage, { viewRef, zoomRef, focusRef }) {
  const { host, camera, overviewView, maxRadius, reducedMotion } = stage;
  // { reset: true } pede para enquadrar o galpão inteiro em vez de manter a câmera anterior.
  const savedView = viewRef.current?.reset ? null : viewRef.current;
  viewRef.current = savedView;
  // Telas em pé (celular) precisam de mais distância para caber o galpão.
  const overview = (r) => (r === overviewView.radius && host.clientWidth < host.clientHeight ? r * 1.6 : r);
  const controls = {
    down: false,
    lastX: 0,
    lastY: 0,
    angle: savedView?.angle ?? 0.63,
    angleGoal: savedView?.angle ?? 0.63,
    radius: savedView?.radius ?? overview(overviewView.radius),
    radiusGoal: savedView?.radius ?? overview(overviewView.radius),
    target: new THREE.Vector3(savedView?.x ?? overviewView.x, 0, savedView?.z ?? overviewView.z),
    targetGoal: new THREE.Vector3(savedView?.x ?? overviewView.x, 0, savedView?.z ?? overviewView.z),
    dragging: null,
    flight: null, // voo em andamento (focusRef); interrompido por qualquer gesto do usuário
    tilt: savedView?.tilt ?? 0.9, // altura/distância da câmera (inclina com dois dedos no celular e com o botão direito no PC)
  };
  // Para o voo onde a câmera está agora: os gestos seguintes partem daí. O voo de saída (locked)
  // não para: no fim dele a tela troca para o pátio.
  const stopFlight = () => {
    if (!controls.flight || controls.flight.locked) return;
    controls.flight = null;
    controls.targetGoal.copy(controls.target);
    controls.angleGoal = controls.angle;
    controls.radiusGoal = controls.radius;
  };
  function cameraUpdate() {
    const [ox, oy, oz] = cameraOffset(controls.angle, controls.radius, controls.tilt);
    camera.position.set(controls.target.x + ox, controls.target.y + oy, controls.target.z + oz);
    camera.lookAt(controls.target);
  }
  cameraUpdate();
  const view = () => ({ angle: controls.angle, radius: controls.radius, x: controls.target.x, y: controls.target.y, z: controls.target.z });
  const fly = (to, { onDone = null, locked = false } = {}) => {
    const from = view();
    controls.flight = createFlight(from, to, performance.now(), { reducedMotion });
    Object.assign(controls.flight, { onDone, locked });
    const end = controls.flight.to;
    controls.targetGoal.set(end.x, end.y, end.z);
    controls.angleGoal = end.angle;
    controls.radiusGoal = end.radius;
  };
  // Chegada pelo teto (voo de entrada): começa em `start` (vista local; vazio = onde está) e voa
  // até a vista padrão do galpão; com start.onArrive (caixa achada pela busca), ele decide o voo.
  const arrive = (start = {}) => {
    if (start.x !== undefined) {
      Object.assign(controls, { angle: start.angle, radius: start.radius });
      controls.target.set(start.x, 0, start.z);
    }
    if (start.onArrive) return start.onArrive();
    fly(arrivalTarget(overviewView, overview(overviewView.radius), start));
  };
  // Saída: voa até `to` (vista local) sem deixar gesto interromper; onDone() no fim.
  const depart = (to, onDone) => fly({ ...to, y: 0 }, { onDone, locked: true });
  zoomRef.current = (amount) => {
    if (controls.flight?.locked) return;
    stopFlight();
    controls.radiusGoal = clampRadius(controls.radiusGoal + amount * (stage.state?.closeUp ? controls.radius / 30 : 1), { maxRadius, closeUp: stage.state?.closeUp });
  };
  // y: altura do ponto mirado (0 = chão; a busca mira na prateleira da caixa). A distância pedida
  // vale para a tela do PC; numa tela estreita (celular em pé) ou com a folha aberta, afasta o
  // bastante para o objeto caber (fitRadius). A vista do galpão inteiro tem a própria regra.
  const fit = (r, inset = stage.state?.inset || 0) => fitRadius(r, { width: host.clientWidth, height: host.clientHeight, inset });
  // Onde a câmera para, para a vista pedida caber na parte livre da tela (à esquerda do cartão, no PC):
  // as caixas achadas que vão para os lados (row), o gaveteiro com o carrinho da caixa de ferramentas
  // (box.pair) ou a caixa de perto (w). Sem nada disso, vale o pedido, só mais longe se preciso (fit).
  let box = null; // { angle, pair: { x, z, w }, near: { x, z, y, w } | null }, com a caixa aberta
  const atPair = (v) => box && !v.solo && Math.hypot(v.x - box.pair.x, v.z - box.pair.z) < 2;
  const place = ({ x, z, y, angle, radius, row, w: wide = 0, ...rest }, inset) => {
    const w = host.clientWidth, h = host.clientHeight;
    const free = w > CARD.wide ? { x: (w - CARD.w) / 2, w: w - CARD.w } : { x: w / 2, w };
    let width = wide && wide + 0.12; // largura que precisa caber (m)
    let side = 0; // do ponto pedido até o meio dela
    if (row && w > CARD.wide) {
      const from = Math.min(row.from, -LABEL), to = Math.max(row.to, LABEL);
      width = (to - from + 0.7) * 1.15; // frente da estante mais perto da câmera que o ponto mirado, + folga dos lados
      side = (from + to) / 2;
      y = row.y;
    } else if (w > h && atPair({ x, z, ...rest })) {
      ({ x, z } = box.pair);
      width = (box.pair.w + 0.15) * 1.12;
    }
    if (!width) return { x, z, y, angle, radius: fit(radius, inset) };
    const r = radius * Math.max(1, (width * pxPerMeter(radius, camera.fov, h)) / free.w);
    side += (w / 2 - free.x) / pxPerMeter(r, camera.fov, h);
    return { x: x + Math.cos(angle) * side, z: z - Math.sin(angle) * side, y, angle, radius: r };
  };
  let asked = null; // última vista aproximada pedida: { view (o pedido), to (depois do ajuste), goal: onde a câmera deve parar }
  const goTo = (view, inset) => {
    const to = place(view, inset);
    fly(to);
    asked = { view, to, goal: [controls.angleGoal, controls.radiusGoal] };
  };
  // row: caixas achadas (boxRow.js); solo: vista que ignora o carrinho da caixa (caixa de estampos de perto)
  focusRef.current = (x, z, radius = 10, angle = 0.63, y = 0, { row = null, solo = false } = {}) => {
    if (controls.flight?.locked) return;
    if (y > 0 || radius !== overviewView.radius) return goTo({ x, z, y, angle, radius, row, solo });
    fly({ x, z, y, angle, radius: overview(radius) });
    asked = null;
  };
  // A caixa de ferramentas abriu, mudou de lugar, pediu para ser vista de perto ou fechou (null): a vista
  // aproximada pedida por último é refeita, a não ser que alguém já tenha mexido na câmera. Se a câmera
  // não estava no gaveteiro, vai até ele e, quando a caixa fecha, volta para onde estava.
  let before = null;
  const refit = (next) => {
    const was = box;
    box = next;
    const { targetGoal, angleGoal, radiusGoal, flight } = controls;
    if (flight?.locked) return;
    if (next?.near) {
      if (!was && !(asked && atPair(asked.view))) before = view();
      stage.state.closeUp = true;
      return fly(place({ ...next.near, solo: true, angle: next.angle, radius: BOX_NEAR }));
    }
    if (!next && before) {
      const back = before;
      before = null;
      asked = null;
      stage.state.closeUp = Boolean(stage.closeUpMem?.before);
      return fly(back);
    }
    if (next && !(asked && atPair(asked.view))) {
      before ??= view();
      stage.state.closeUp = true;
      return goTo({ ...next.pair, w: 0, ...PAIR, angle: next.angle });
    }
    const still = asked && targetGoal.x === asked.to.x && targetGoal.z === asked.to.z && angleGoal === asked.goal[0] && radiusGoal === asked.goal[1];
    if (was?.near ? asked : still && host.clientWidth > host.clientHeight) goTo(asked.view); // em pé o carrinho não entra na vista
  };
  // Celular: deslizar pelo chão (preso dentro de bounds) e inclinar (dedos subindo = mais de cima).
  const pan = (dx, dz, bounds) => {
    if (controls.flight?.locked) return;
    stopFlight();
    const next = clampTarget({ x: controls.targetGoal.x + dx, z: controls.targetGoal.z + dz }, bounds);
    controls.target.x += next.x - controls.targetGoal.x;
    controls.target.z += next.z - controls.targetGoal.z;
    controls.targetGoal.x = next.x;
    controls.targetGoal.z = next.z;
  };
  const tiltBy = (deltaPx) => {
    if (controls.flight?.locked) return;
    stopFlight();
    controls.tilt = clampTilt(controls.tilt * (1 - deltaPx * 0.01));
  };
  return { controls, update: cameraUpdate, stop: stopFlight, overview, view, arrive, depart, pan, tiltBy, refit };
}
