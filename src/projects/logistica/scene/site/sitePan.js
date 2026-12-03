import * as THREE from "three";

// Câmera livre do pátio: arrastar com o botão direito (ou o do meio) leva o chão junto com o cursor,
// a roda aproxima na direção do cursor (como num mapa) e as setas / WASD andam pelo chão. O alvo
// fica dentro do pátio com folga (panLimits), para a vista não se perder no campo.
export const PAN = { margin: 150, keyStep: 0.12 };

export const panLimits = (b) => ({ minX: b.minX - PAN.margin, maxX: b.maxX + PAN.margin, minZ: b.minZ - PAN.margin, maxZ: b.maxZ + PAN.margin });

export function clampTarget(p, lim) {
  if (!lim) return { x: p.x, z: p.z };
  return { x: Math.min(lim.maxX, Math.max(lim.minX, p.x)), z: Math.min(lim.maxZ, Math.max(lim.minZ, p.z)) };
}

// Novo alvo ao trocar a distância de oldR para newR mantendo o ponto do cursor no mesmo lugar da tela.
export function zoomTowards(target, point, oldR, newR) {
  const k = 1 - newR / oldR;
  return { x: target.x + (point.x - target.x) * k, z: target.z + (point.z - target.z) * k };
}

// Passo de tecla no chão: "up" vai para onde a câmera olha; "right" para a direita da tela.
export function keyPanStep(angle, radius, dir) {
  const step = radius * PAN.keyStep;
  const fx = -Math.sin(angle);
  const fz = -Math.cos(angle);
  const [rx, rz] = [-fz, fx];
  const v = { up: [fx, fz], down: [-fx, -fz], right: [rx, rz], left: [-rx, -rz] }[dir] ?? [0, 0];
  return { dx: v[0] * step, dz: v[1] * step };
}

const KEYS = { ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right" };
const typing = (el) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === "INPUT" && !/^(range|checkbox|radio|button)$/.test(el.type)));

export function attachSitePan(stage) {
  const { camera, renderer, controls } = stage;
  const el = renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  let grab = null; // { pointerId, x, z } ponto do chão preso ao cursor

  const groundUnder = (e) => {
    const rect = el.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray.intersectPlane(ground, hit) ? { x: hit.x, z: hit.z } : null;
  };
  const moveTo = (p, snap) => {
    const c = clampTarget(p, controls.limits);
    controls.targetGoal.set(c.x, 0, c.z);
    if (!snap) return;
    controls.target.copy(controls.targetGoal);
    stage.updateCamera(0); // a câmera acompanha já: o próximo ponto do cursor é medido na vista nova
  };

  const onDown = (e) => {
    if (e.button !== 1 && e.button !== 2) return;
    const at = groundUnder(e);
    if (!at) return;
    e.preventDefault();
    grab = { pointerId: e.pointerId, ...at };
    el.setPointerCapture?.(e.pointerId);
    el.style.cursor = "move";
  };
  const onMove = (e) => {
    if (!grab || e.pointerId !== grab.pointerId) return;
    const at = groundUnder(e);
    if (at) moveTo({ x: controls.target.x + grab.x - at.x, z: controls.target.z + grab.z - at.z }, true);
  };
  const onUp = (e) => {
    if (!grab || e.pointerId !== grab.pointerId) return;
    grab = null;
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
    el.style.cursor = "";
  };
  const onWheel = (e) => {
    e.preventDefault();
    const old = controls.radiusGoal;
    stage.zoom(Math.exp(e.deltaY * 0.0012));
    const at = groundUnder(e);
    if (at && controls.radiusGoal !== old) moveTo(zoomTowards(controls.targetGoal, at, old, controls.radiusGoal), false);
  };
  const onKey = (e) => {
    const dir = KEYS[e.code];
    if (!dir || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || typing(document.activeElement)) return;
    if (el.closest(".log-flying")) return;
    e.preventDefault();
    const { dx, dz } = keyPanStep(controls.angle, controls.radius, dir);
    moveTo({ x: controls.targetGoal.x + dx, z: controls.targetGoal.z + dz }, false);
  };

  const listeners = [
    [el, "pointerdown", onDown],
    [el, "pointermove", onMove],
    [el, "pointerup", onUp],
    [el, "pointercancel", onUp],
    [el, "wheel", onWheel, { passive: false }],
    [window, "keydown", onKey],
  ];
  listeners.forEach(([t, type, fn, opts]) => t.addEventListener(type, fn, opts));
  return () => listeners.forEach(([t, type, fn]) => t.removeEventListener(type, fn));
}
