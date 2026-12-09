import { pathTypes } from "../../domain/constants.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";
import { stationObstacle } from "../../domain/hangar/stationLayout.js";
import { cartDuration, cartRounds, normalizeCart } from "../../domain/replenish/cart.js";
import { samplePath } from "../../scene/hangar/buildDrawn.js";
import { buildGrid } from "../../scene/nav/route.js";
import { planCartRound } from "../../scene/nav/cartRoute.js";

const center = (pts) => ({ x: pts.reduce((s, p) => s + p.x, 0) / pts.length, z: pts.reduce((s, p) => s + p.z, 0) / pts.length });

// Paradas de uma volta: um kanban por parada (com as caixas dele); caixa de pescador no ponto de
// recolha mais perto (sem ponto, no próprio armário).
export function stopsOf(layout, items) {
  const pickups = (layout.areas || []).filter((a) => a.type === "pickup" && a.points?.length >= 3).map((a) => ({ id: a.id, ...center(a.points) }));
  const by = new Map();
  for (const it of items) {
    let stop;
    if (it.targetKind === "kanban") {
      const k = layout.kanbans.find((x) => x.id === it.targetId);
      if (!k) continue;
      stop = { id: k.id, x: k.x, z: k.z, rotation: k.rotation || 0 };
    } else {
      const p = (layout.pescadores || []).find((x) => x.id === it.targetId);
      if (!p) continue;
      const near = pickups.reduce((b, q) => (!b || Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? q : b), null);
      const at = near || p;
      stop = { id: near ? near.id : p.id, x: at.x, z: at.z, access: [{ x: at.x, z: at.z + 1.2 }] };
    }
    const cur = by.get(stop.id) || { ...stop, boxes: 0 };
    cur.boxes += 1;
    by.set(stop.id, cur);
  }
  return [...by.values()];
}

// Grade do GPS com as rotas desenhadas como caminho preferido do carrinho.
function gridOf(building) {
  const l = building.content;
  const bounds = hallBounds({ width: building.width, depth: building.depth, height: building.height }, { gates: building.gates, docks: building.docks });
  const roads = (l.paths || [])
    .filter((p) => p.points?.length >= 2)
    .map((p) => ({ points: samplePath(p.points).map(({ x, z }) => ({ x, z })), width: p.width || pathTypes[p.type]?.width || 1 }));
  return { bounds, grid: buildGrid(bounds, [...(l.kanbans || []), ...(l.areas || []).map(stationObstacle).filter(Boolean)], roads) };
}

// O cálculo da rota é caro (centenas de ms com várias paradas): fica guardado pela geometria do
// hangar e pelas paradas. Mexer em estoque, nos pedidos da mesma volta ou o relógio andar não refaz.
const CACHE_MAX = 48;
const grids = new Map();
const routes = new Map();
const remember = (map, key, make) => {
  if (map.has(key)) return map.get(key);
  const v = make();
  map.set(key, v);
  if (map.size > CACHE_MAX) map.delete(map.keys().next().value);
  return v;
};
function geometryKey(b) {
  const l = b.content;
  return JSON.stringify([
    b.width, b.depth, b.height, b.gates, b.docks,
    (l.kanbans || []).map((k) => [k.id, k.x, k.z, k.rotation || 0]),
    (l.areas || []).map(({ name, ...a }) => a), // a estação ocupa conforme tipo, avião, estágio...
    (l.paths || []).map((p) => [p.type, p.width, p.points]),
    (l.pescadores || []).map((p) => [p.id, p.x, p.z]),
  ]);
}

// Voltas do carrinho de cada hangar com horários: Map(buildingId → { cart, rounds, planOf(round) }).
export function cartPlans(factory, queue, now) {
  const out = new Map();
  for (const b of factory?.buildings || []) {
    const cart = normalizeCart(b.content?.cart);
    if (b.type !== "hangar" || !b.content || !cart.times.length) continue;
    const items = queue.filter((i) => i.buildingId === b.id && i.kind !== "sugestao");
    let geo = null;
    const planOf = (its) => {
      geo ??= geometryKey(b);
      const stops = stopsOf(b.content, its);
      return remember(routes, geo + JSON.stringify(stops), () => {
        const space = remember(grids, geo, () => gridOf(b));
        return planCartRound(space.grid, space.bounds, stops);
      });
    };
    const rounds = cartRounds(cart, items, now, (its) => cartDuration(planOf(its).length, its.length));
    out.set(b.id, { cart, rounds, planOf: (r) => planOf(r.items) });
  }
  return out;
}
