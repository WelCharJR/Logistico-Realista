import { cameraOffset, clampRadius, fitRadius } from "./zoomLimits.js";
import * as THREE from "three";
import { createFlight } from "../core/cameraFlight.js";
import { clampTarget, clampTilt } from "../../domain/mobile/gestures.js";

// Onde termina a chegada: a vista padrão (centro e distância `radius`). Vindo do pátio (start com
// ângulo), mantém o ângulo de quem chega: num prédio girado a descida não dá meia-volta.
export const arrivalTarget = (overview, radius, start = {}) => ({ x: overview.x, z: overview.z, radius, angle: start.angle ?? overview.angle });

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
  let asked = null; // última vista aproximada pedida: { to, radius (antes do ajuste), goal: onde a câmera deve parar }
  focusRef.current = (x, z, radius = 10, angle = 0.63, y = 0) => {
    if (controls.flight?.locked) return;
    const wide = y <= 0 && radius === overviewView.radius;
    const to = { x, z, y, angle, radius: wide ? overview(radius) : fit(radius) };
    fly(to);
    asked = wide ? null : { to, radius, goal: [controls.angleGoal, controls.radiusGoal] };
  };
  // Mudou a altura coberta (caixa de ferramentas abriu ou fechou): a vista aproximada pedida por
  // último é refeita para caber, a não ser que alguém já tenha mexido na câmera.
  const refit = (inset) => {
    const { targetGoal, angleGoal, radiusGoal, flight } = controls;
    if (!asked || flight?.locked || targetGoal.x !== asked.to.x || targetGoal.z !== asked.to.z || angleGoal !== asked.goal[0] || radiusGoal !== asked.goal[1]) return;
    asked.to = { ...asked.to, radius: fit(asked.radius, inset) };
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
