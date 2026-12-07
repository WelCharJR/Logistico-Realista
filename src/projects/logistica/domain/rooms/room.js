// Salas do hangar: copa, supervisores, máquinas, ferramentaria, vestiário, auditório… presas a uma
// parede comprida (frente = maxZ, fundo = minZ), no térreo ou no andar de cima.
// Estrutura: { id: "SL-NN", type, name, wall: "front"|"back", x, length, depth, floor: 0|1 }
// x: centro ao longo da parede (m); a sala vai da parede para dentro `depth` metros.

export const ROOM = { minLength: 2, maxLength: 20, minDepth: 2, maxDepth: 8, step: 0.5, endGap: 0.5, storey: 3.5, upperMinHeight: 8, stairWidth: 1.2, nameMax: 40 };

export const ROOM_TYPES = {
  copa: { label: "Copa", length: 6, depth: 4, floor: 0, color: "#c9773a" },
  supervisores: { label: "Sala dos supervisores", length: 8, depth: 5, floor: 0, color: "#2f55e4" },
  maquinas: { label: "Sala de máquinas", length: 6, depth: 5, floor: 0, color: "#5b6472" },
  ferramentaria: { label: "Ferramentaria", length: 10, depth: 5, floor: 0, color: "#d39b16" },
  vestiario: { label: "Vestiário/banheiro", length: 6, depth: 4, floor: 0, color: "#1fa37a" },
  auditorio: { label: "Auditório", length: 14, depth: 6, floor: 1, color: "#8b5cf6" },
  generica: { label: "Sala", length: 6, depth: 4, floor: 0, color: "#64748b" },
};

const step = (v) => Math.round(v / ROOM.step) * ROOM.step;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, fallback) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : fallback);

export function normalizeRoom(raw = {}) {
  const type = ROOM_TYPES[raw.type] ? raw.type : "generica";
  const def = ROOM_TYPES[type];
  const name = typeof raw.name === "string" && raw.name.trim() ? [...raw.name.trim()].slice(0, ROOM.nameMax).join("") : def.label;
  return {
    id: typeof raw.id === "string" ? raw.id : "",
    type,
    name,
    wall: raw.wall === "back" ? "back" : "front",
    x: Math.round(num(raw.x, 0) * 100) / 100,
    length: clamp(step(num(raw.length, def.length)), ROOM.minLength, ROOM.maxLength),
    depth: clamp(step(num(raw.depth, def.depth)), ROOM.minDepth, ROOM.maxDepth),
    floor: raw.floor === 1 ? 1 : raw.floor === 0 ? 0 : def.floor && raw.floor === undefined ? def.floor : 0,
  };
}

// Sala crua do backup: confere os tipos antes de normalizar (para recusar arquivo estragado).
export const validRoom = (r) =>
  !!r && typeof r.id === "string" && typeof r.type === "string" && typeof r.name === "string" && (r.wall === "front" || r.wall === "back") && [r.x, r.length, r.depth].every(Number.isFinite) && (r.floor === 0 || r.floor === 1);

const pad = (n) => String(n).padStart(2, "0");
export function nextRoomId(list) {
  const used = new Set((list || []).map((r) => r.id));
  let n = 1;
  while (used.has("SL-" + pad(n))) n++;
  return "SL-" + pad(n);
}

export function newRoom(type, wall, x, id) {
  const t = ROOM_TYPES[type] ? type : "generica";
  const d = ROOM_TYPES[t];
  return { id, type: t, name: d.label, wall: wall === "back" ? "back" : "front", x, length: d.length, depth: d.depth, floor: d.floor };
}
