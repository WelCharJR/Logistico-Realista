import { pointAlong, rankKanbans, routeLength } from "./route.js";
import { CART } from "../../domain/replenish/cart.js";

// Volta do carrinho de reposição dentro do hangar: sai da entrada da logística, passa pelas paradas
// (kanbans ou pontos de recolha) na ordem do vizinho mais perto e volta. Usa a grade do GPS.
const PHASE = { down: 0.12, up: 0.12 }; // fração da parada para descer e subir; o resto é encher

const inside = (bounds, wall, z) => ({ x: wall === "left" ? bounds.minX + 1 : bounds.maxX - 1, z });
// Saídas possíveis: as entradas da logística; sem elas, o portão que existe (o da esquerda primeiro).
export function startsOf(bounds) {
  const doors = (bounds.logisticsDoors || []).map((d) => inside(bounds, d.wall, d.z));
  if (doors.length) return doors;
  return [inside(bounds, bounds.gates?.start === false && bounds.gates?.end !== false ? "right" : "left", 0)];
}
export const logisticsStart = (bounds) => startsOf(bounds)[0];

const target = (p) => ({ id: "@start", x: p.x, z: p.z, access: [{ x: p.x, z: p.z }] });

// stops: [{ id, x, z, rotation?, access?, boxes }]
// Tenta cada saída e fica com a volta mais curta.
export function planCartRound(grid, bounds, stops) {
  return startsOf(bounds)
    .map((start) => planFrom(grid, start, stops))
    .reduce((best, p) => (!best || p.length < best.length ? p : best), null);
}

function planFrom(grid, start, stops) {
  const points = [start];
  const order = [];
  const stopsAt = [];
  let cur = start;
  let left = stops.slice();
  const extend = (pts) => points.push(...pts.slice(1));
  while (left.length) {
    const ranked = rankKanbans(grid, cur, left);
    const best = ranked[0];
    const stop = best ? left.find((s) => s.id === best.id) : left[0];
    if (best) extend(best.points);
    else points.push({ x: stop.x, z: stop.z }); // sem caminho: em linha reta (na vida real o carrinho dá um jeito)
    order.push(stop.id);
    stopsAt.push({ id: stop.id, at: routeLength(points), boxes: stop.boxes || 1 });
    cur = points.at(-1);
    left = left.filter((s) => s !== stop);
  }
  const home = rankKanbans(grid, cur, [target(start)])[0];
  if (home) extend(home.points);
  else points.push(start);
  return { points, length: routeLength(points), order, stopsAt };
}

// Onde está o carrinho t segundos depois da saída.
export function cartPose(plan, t, { speed = CART.speed, perBox = CART.perBox } = {}) {
  let clock = 0, dist = 0;
  for (const s of plan.stopsAt) {
    const drive = (s.at - dist) / speed;
    if (t < clock + drive) return { ...pose(plan, dist + (t - clock) * speed), stopId: null, phase: "drive", f: 0 };
    clock += drive;
    dist = s.at;
    const dwell = perBox * s.boxes;
    if (t < clock + dwell) {
      const f = (t - clock) / dwell;
      const phase = f < PHASE.down ? "down" : f > 1 - PHASE.up ? "up" : "fill";
      const into = phase === "down" ? f / PHASE.down : phase === "up" ? (f - (1 - PHASE.up)) / PHASE.up : (f - PHASE.down) / (1 - PHASE.down - PHASE.up);
      return { ...pose(plan, dist), stopId: s.id, phase, f: into };
    }
    clock += dwell;
  }
  const p = pose(plan, dist + (t - clock) * speed);
  return { ...p, stopId: null, phase: "drive", f: 0 };
}

function pose(plan, distance) {
  const p = pointAlong(plan.points, distance);
  return { x: p.x, z: p.z, angle: p.heading, done: p.done && distance >= plan.length };
}
