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
const SUBJECT = 0.9; // largura do quadro ou da gaveta vistos de perto, em alturas de tela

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
  const view = () => ({ angle: controls.angle, radius: controls.radius, x: controls.target.x, z: controls.target.z });
  const fly = (to, { onDone = null, locked = false } = {}) => {
    const from = { ...view(), y: controls.target.y };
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
  // Onde a câmera para, para a vista pedida caber na parte livre da tela: o vão ao lado da caixa de
  // ferramentas (boxSpot), ou à esquerda do cartão quando as caixas achadas (row) vão para os lados.
  // Sem vão, vale o pedido, só mais longe se for preciso (fit).
  let boxSpot = null; // { x: centro, w } em px
  const place = ({ x, z, y, angle, radius, aside, row }, inset) => {
    const w = host.clientWidth;
    const spot = boxSpot || (row && w > CARD.wide ? { x: (w - CARD.w) / 2, w: w - CARD.w } : null);
    if (!spot) return { x, z, y, angle, radius: fit(radius, inset) };
    const px = pxPerMeter(radius, camera.fov, host.clientHeight);
    const from = row ? Math.min(row.from, -LABEL) : 0, to = row ? Math.max(row.to, LABEL) : 0;
    // frente da estante mais perto da câmera que o ponto mirado (1,15), + folga dos lados
    const need = row ? (to - from + 0.7) * 1.15 * px : SUBJECT * host.clientHeight;
    const r = radius * Math.max(1, need / spot.w);
    const side = (row ? (from + to) / 2 : -aside) + (w / 2 - spot.x) / pxPerMeter(r, camera.fov, host.clientHeight);
    return { x: x + Math.cos(angle) * side, z: z - Math.sin(angle) * side, y: row?.y ?? y, angle, radius: r };
  };
  let asked = null; // última vista aproximada pedida: { view (o pedido), to (depois do ajuste), goal: onde a câmera deve parar }
  // aside: quantos metros à direita do objeto o ponto mirado está; row: caixas achadas (boxRow.js)
  focusRef.current = (x, z, radius = 10, angle = 0.63, y = 0, { aside = 0, row = null } = {}) => {
    if (controls.flight?.locked) return;
    const wide = y <= 0 && radius === overviewView.radius;
    const view = { x, z, y, angle, radius, aside, row };
    const to = wide ? { x, z, y, angle, radius: overview(radius) } : place(view);
    fly(to);
    asked = wide ? null : { view, to, goal: [controls.angleGoal, controls.radiusGoal] };
  };
  // Mudou a parte coberta (caixa de ferramentas abriu ou fechou): a vista aproximada pedida por
  // último é refeita para caber, a não ser que alguém já tenha mexido na câmera.
  // inset: px cobertos embaixo; spot: o vão livre ao lado da caixa (null: ela está embaixo, ou fechada)
  const refit = (inset, spot = null) => {
    boxSpot = spot;
    const { targetGoal, angleGoal, radiusGoal, flight } = controls;
    if (!asked || flight?.locked || targetGoal.x !== asked.to.x || targetGoal.z !== asked.to.z || angleGoal !== asked.goal[0] || radiusGoal !== asked.goal[1]) return;
    asked.to = place(asked.view, inset);
    fly(asked.to);
    asked.goal = [controls.angleGoal, controls.radiusGoal];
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
