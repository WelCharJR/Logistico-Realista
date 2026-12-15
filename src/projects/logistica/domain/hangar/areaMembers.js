// De que área é cada item do hangar. Nada é guardado: o item pertence à área cujo contorno contém
// o centro dele (mover o item ou a área muda a resposta). Áreas sobrepostas: vale a menor, a mais
// específica (empate: a primeira da lista). Sem React nem Three.js, para testar no Node.
import { isBoard } from "../tools/cabinet.js";

export const MEMBER_KINDS = { kanban: "Kanban", cabinet: "Gaveteiro", board: "Quadro", brocario: "Brocário", pescador: "Pescador" };

// Ray casting: vale para contorno côncavo (em L). Menos de 3 pontos não contém nada.
export function pointInPolygon(p, points) {
  if (!p || !points || points.length < 3) return false;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i],
      b = points[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

export function polygonArea(points) {
  if (!points || points.length < 3) return 0;
  let s = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    s += a.x * b.z - b.x * a.z;
  }
  return Math.abs(s) / 2;
}

export function areaAt(layout, p) {
  let best = null,
    bestSize = Infinity;
  for (const a of layout?.areas || []) {
    if (!pointInPolygon(p, a.points)) continue;
    const size = polygonArea(a.points);
    if (size < bestSize) [best, bestSize] = [a, size];
  }
  return best;
}

// Itens que podem pertencer a uma área, na ordem de MEMBER_KINDS.
function members(layout) {
  const l = layout || {};
  return [
    ...(l.kanbans || []).map((o) => ({ o, kind: "kanban" })),
    ...(l.cabinets || []).filter((c) => !isBoard(c)).map((o) => ({ o, kind: "cabinet" })),
    ...(l.cabinets || []).filter(isBoard).map((o) => ({ o, kind: "board" })),
    ...(l.brocarios || []).map((o) => ({ o, kind: "brocario" })),
    ...(l.pescadores || []).map((o) => ({ o, kind: "pescador" })),
  ];
}

const placeOf = (layout, o) => {
  const base = o.on ? (layout?.pescadores || []).find((p) => p.id === o.on) || o : o; // brocário em cima do pescador
  return Number.isFinite(base.x) && Number.isFinite(base.z) ? { x: base.x, z: base.z } : null;
};

export function itemPosition(layout, id) {
  const m = members(layout).find(({ o }) => o.id === id);
  return m ? placeOf(layout, m.o) : null;
}

export function areaOfItem(layout, id) {
  const p = itemPosition(layout, id);
  return p ? areaAt(layout, p) : null;
}

// [{ id, kind, label, name, x, z, rotation }] dos itens que pertencem à área (tipo, depois nome).
export function itemsInArea(layout, areaId) {
  const order = Object.keys(MEMBER_KINDS);
  return members(layout)
    .map(({ o, kind }) => ({ o, kind, p: placeOf(layout, o) }))
    .filter(({ p }) => p && areaAt(layout, p)?.id === areaId)
    .map(({ o, kind, p }) => ({ id: o.id, kind, label: MEMBER_KINDS[kind], name: o.name || "", x: p.x, z: p.z, rotation: Number(o.rotation) || 0 }))
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.name.localeCompare(b.name, "pt-BR"));
}

// Linha do card do item: "Área: Asa KC-390" ou "Sem área" (área sem nome mostra o código).
export const areaLabel = (area) => (area ? "Área: " + (area.name?.trim() || area.id) : "Sem área");
