import { easeInOut, shortestAngle } from "../core/cameraFlight.js";
import { toWorld } from "../../domain/factory/pose.js";
import { overviewFor } from "../hangar/overviewView.js";

// Voos da câmera do pátio na entrada e na saída de um hangar (900 ms, mesmo ease-in-out da
// cameraFlight e de --ease-in-out), por cima: o telhado sobe e some e a câmera entra pelo teto.
// O voo assume a câmera do palco: a cada quadro o laço do pátio chama stage.flight.update(agora)
// antes de updateCamera (valor e meta iguais: sem amortecer).
export const SITE_FLIGHT_MS = 900;
export const ROOF_VIEW_FACTOR = 1.25; // um pouco mais longe que a vista padrão: a chegada ainda desce
export const ROOF_LIFT = 6; // metros que o telhado sobe antes de sumir
export const ROOF_RISE = 0.55; // parte do caminho em que ele só sobe (sólido); no resto some lá em cima

const viewOf = (controls) => ({ angle: controls.angle, radius: controls.radius, x: controls.target.x, z: controls.target.z });

// Vista em cima do teto (coordenadas do pátio): o centro da vista padrão do hangar, no ângulo
// `angle` da câmera (não gira à toa) e um pouco mais longe que ela.
export function roofView(building, angle) {
  const o = overviewFor({ width: building.width, depth: building.depth, height: building.height });
  const p = toWorld(building, o);
  return { x: p.x, z: p.z, angle, radius: o.radius * ROOF_VIEW_FACTOR };
}

// O telhado do voo, pelo quanto dele ainda está lá (`a`: 1 = no lugar, 0 = sumido): primeiro sobe
// inteiro até ROOF_LIFT e só depois some lá em cima (na saída, ao contrário: aparece lá e desce).
const opened = (a) => 1 - Math.min(1, Math.max(0, a));
export const roofLift = (a) => Math.min(1, opened(a) / ROOF_RISE) * ROOF_LIFT;
export const roofFade = (a) => Math.min(1, Math.max(0, 1 - (opened(a) - ROOF_RISE) / (1 - ROOF_RISE)));

// Voo genérico do pátio: from/to são vistas { angle, radius, x, z }; o telhado do prédio `id` vai de
// roofFrom a roofTo. onDone(vista final) no fim. Devolve o voo (com cancel()).
export function flySite(stage, layer, { id, from, to, roofFrom, roofTo, onDone }) {
  const { controls } = stage;
  const target = { ...to, angle: shortestAngle(from.angle, to.angle) };
  let start = null;
  const set = (view) => {
    Object.assign(controls, { angle: view.angle, angleGoal: view.angle, radius: view.radius, radiusGoal: view.radius });
    controls.target.set(view.x, 0, view.z);
    controls.targetGoal.copy(controls.target);
  };
  const flight = {
    update(now) {
      if (start === null) start = now; // o relógio começa no primeiro quadro desenhado
      const raw = Math.min(1, (now - start) / SITE_FLIGHT_MS);
      const e = easeInOut(raw);
      const lerp = (a, b) => a + (b - a) * e;
      set({ angle: lerp(from.angle, target.angle), radius: lerp(from.radius, target.radius), x: lerp(from.x, target.x), z: lerp(from.z, target.z) });
      layer.setRoofOpacity(id, lerp(roofFrom, roofTo));
      if (raw < 1) return;
      stage.flight = null;
      onDone?.({ ...to });
    },
    cancel() {
      if (stage.flight === flight) stage.flight = null;
    },
  };
  // um voo no meio de outro (sair e já entrar noutro): o telhado do anterior volta ao lugar
  if (stage.flight?.roofId && stage.flight.roofId !== id) layer.setRoofOpacity(stage.flight.roofId, 1);
  flight.roofId = id;
  set(from);
  layer.setRoofOpacity(id, roofFrom);
  stage.flight = flight;
  return flight;
}

// Entrada: do ponto atual até em cima do teto, telhado de 1 a 0 (subindo). onDone(vista no pátio) no fim.
export function flyIn(stage, layer, building, { onDone } = {}) {
  const from = viewOf(stage.controls);
  const to = roofView(building, from.angle);
  return flySite(stage, layer, { id: building.id, from, to, roofFrom: 1, roofTo: 0, onDone });
}

// Saída: de cima do teto (from) de volta à vista anterior do pátio (to), telhado de 0 a 1 (descendo).
export function flyOut(stage, layer, building, from, to, { onDone } = {}) {
  return flySite(stage, layer, { id: building.id, from, to, roofFrom: 0, roofTo: 1, onDone });
}
