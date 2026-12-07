import { panDelta } from "../../domain/mobile/gestures.js";
import { clampRadius, orbitZoomStep } from "./zoomLimits.js";

// Visão livre no PC: arrastar com o esquerdo desliza pelo chão (como um dedo no celular); direito,
// do meio ou Shift+esquerdo giram para os lados (x) e inclinam (y); a rodinha aproxima no cursor.
// De perto de um gaveteiro/pescador o esquerdo faz o giro antigo (y aproxima), sem deslizar.
// Toque não passa por aqui (o celular tem os próprios gestos): "orbit" é o giro antigo.
export function mouseMode({ button, shiftKey = false, pointerType = "mouse", closeUp = false }) {
  if (pointerType === "touch") return button === 0 ? "orbit" : null;
  if (button === 2 || button === 1 || (button === 0 && shiftKey)) return "turn";
  if (button !== 0) return null;
  return closeUp ? "orbit" : "pan";
}

// Rodinha: deltaY < 0 aproxima. O alvo anda em direção ao ponto do chão sob o mouse na mesma
// proporção do zoom (o que está sob o cursor fica sob o cursor). clamp limita a distância.
export function wheelZoom({ target, radius, point, deltaY, clamp }) {
  const next = clamp(radius * Math.exp(deltaY * 0.0012));
  if (!point || next === radius) return { radius: next, target: { x: target.x, z: target.z } };
  const k = 1 - next / radius;
  return { radius: next, target: { x: target.x + (point.x - target.x) * k, z: target.z + (point.z - target.z) * k } };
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

// Liga a rodinha do mouse à câmera do hangar. floorUnder(e) → ponto do chão sob o mouse (ou null).
export function createWheelHandler({ controls, rig, state, maxRadius, floorUnder, bounds }) {
  return (e) => {
    e.preventDefault();
    if (controls.flight?.locked) return;
    rig.stop();
    const deltaY = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY; // Firefox às vezes manda em linhas
    const z = wheelZoom({
      target: controls.targetGoal,
      radius: controls.radiusGoal,
      point: state.closeUp ? null : floorUnder(e), // de perto da gaveta: só aproxima, sem andar
      deltaY,
      clamp: (r) => clampRadius(r, { maxRadius, closeUp: state.closeUp }),
    });
    controls.radiusGoal = z.radius;
    rig.pan(z.target.x - controls.targetGoal.x, z.target.z - controls.targetGoal.z, bounds());
  };
}
