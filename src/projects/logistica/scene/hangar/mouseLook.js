import { panDelta } from "../../domain/mobile/gestures.js";
import { clampRadius, orbitZoomStep } from "./zoomLimits.js";

// Visão livre no PC, com os mesmos botões do pátio: arrastar com o esquerdo gira (x) e inclina (y);
// direito, do meio ou Shift+esquerdo deslizam pelo chão (como um dedo no celular); a rodinha aproxima.
// De perto de um gaveteiro/pescador o esquerdo faz o giro antigo (y aproxima), sem inclinar.
// Toque não passa por aqui (o celular tem os próprios gestos): "orbit" é o giro antigo.
export function mouseMode({ button, shiftKey = false, pointerType = "mouse", closeUp = false }) {
  if (pointerType === "touch") return button === 0 ? "orbit" : null;
  if (button === 2 || button === 1 || (button === 0 && shiftKey)) return "pan";
  if (button !== 0) return null;
  return closeUp ? "orbit" : "turn";
}

// Aplica o arrasto. Devolve o quanto girou (para o embalo ao soltar).
export function freeLook(mode, { dx, dy }, { controls, rig, viewportH, bounds, maxRadius, closeUp = false }) {
  if (mode === "pan") {
    const d = panDelta(dx, dy, controls.angle, controls.radius, viewportH);
    rig.pan(d.dx, d.dz, bounds);
    return 0;
  }
  const turn = -dx * 0.006;
  controls.angleGoal += turn;
  controls.angle = controls.angleGoal;
  if (mode === "orbit") {
    // giro antigo (toque, ou de perto da peça): y afasta/aproxima, 1:1 com o dedo/mouse
    controls.radiusGoal = clampRadius(controls.radiusGoal + orbitZoomStep(dy, controls.radius, closeUp), { maxRadius, closeUp, orbit: true });
    controls.radius = controls.radiusGoal;
  } else if (dy) rig.tiltBy(dy);
  return turn;
}
