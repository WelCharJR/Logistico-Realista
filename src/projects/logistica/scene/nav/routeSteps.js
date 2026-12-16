// Instruções da rota a pé (vire, siga, pegue a estrada…) e a posição ao longo dela para animar a
// caminhada. Sem Three.js, como route.js (que monta a rota).
import { ROUTE } from "./routeGrid.js";

const TURN_MIN = (25 * Math.PI) / 180; // abaixo disso é "siga em frente"

const turnAt = (a, b, c) => {
  const ax = b.x - a.x,
    az = b.z - a.z,
    bx = c.x - b.x,
    bz = c.z - b.z;
  const angle = Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
  if (Math.abs(angle) < TURN_MIN) return null;
  // Visto de cima (y para cima), cruz positiva = virar à direita.
  return angle > 0 ? "right" : "left";
};

// Aceita a rota ({ segments }) ou só a lista de pontos.
// [{ type: "start" | "left" | "right" | "road" | "trail" | "arrive", turn?, onRoad, distance }]
//   road = pegar a estrada aqui; trail = sair dela (caminho criado). distance = metros até o próximo passo.
export function routeSteps(route) {
  const segments = Array.isArray(route) ? [{ onRoad: false, points: route }] : route.segments;
  const points = [],
    roadAt = []; // roadAt[i]: o trecho que termina em points[i] está na estrada
  segments.forEach((s, si) =>
    s.points.forEach((p, pi) => {
      if (si && !pi) return; // ponto de junção já está na lista
      points.push(p);
      roadAt.push(s.onRoad);
    }),
  );
  if (points.length < 2) return [{ type: "arrive", onRoad: false, distance: 0 }];
  const steps = [{ type: "start", onRoad: roadAt[1], distance: 0 }];
  for (let i = 1; i < points.length; i++) {
    steps[steps.length - 1].distance += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    if (i === points.length - 1) break;
    const turn = turnAt(points[i - 1], points[i], points[i + 1]);
    if (roadAt[i + 1] !== roadAt[i]) steps.push({ type: roadAt[i + 1] ? "road" : "trail", turn, onRoad: roadAt[i + 1], distance: 0 });
    else if (turn) steps.push({ type: turn, turn, onRoad: roadAt[i + 1], distance: 0 });
  }
  steps.push({ type: "arrive", onRoad: false, distance: 0 });
  // Passos minúsculos (< 1 m) só poluem as instruções: somam no vizinho.
  const tidy = [];
  for (const step of steps) {
    const prev = tidy[tidy.length - 1];
    if (prev && prev.type !== "arrive" && prev.distance < ROUTE.minStep && step.type !== "arrive") {
      // o passo curto some; o seguinte herda a distância. Entrar/sair da estrada vale mais que a curva:
      // "pegue a estrada" seguido de "vire à direita" logo depois vira "pegue a estrada à direita".
      const event = prev.type === "road" || prev.type === "trail";
      tidy[tidy.length - 1] = event
        ? { ...step, type: prev.type, turn: step.turn || prev.turn, distance: step.distance + prev.distance }
        : { ...step, distance: step.distance + prev.distance };
    } else if (prev && step.type !== "arrive" && step.distance < ROUTE.minStep && step.type !== "road" && step.type !== "trail") {
      prev.distance += step.distance;
    } else tidy.push({ ...step });
  }
  return tidy;
}

// Posição a `distance` metros do início, com a direção (rad, como rotation.y) do trecho.
export function pointAlong(points, distance) {
  let left = Math.max(0, distance);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    const seg = Math.hypot(b.x - a.x, b.z - a.z);
    const heading = Math.atan2(b.x - a.x, b.z - a.z);
    if (left <= seg || i === points.length - 1) {
      const t = seg ? Math.min(1, left / seg) : 1;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading, done: left >= seg && i === points.length - 1 };
    }
    left -= seg;
  }
  const p = points[points.length - 1] || { x: 0, z: 0 };
  return { x: p.x, z: p.z, heading: 0, done: true };
}

export const walkSeconds = (meters) => meters / ROUTE.walkSpeed;
