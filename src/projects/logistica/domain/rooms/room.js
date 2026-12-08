// Salas do hangar: copa, supervisores, máquinas, ferramentaria, vestiário, auditório… presas a uma
// parede comprida (frente = maxZ, fundo = minZ), no térreo ou no andar de cima.
// Estrutura: { id: "SL-NN", type, name, wall: "front"|"back", x, length, depth, floor: 0|1, ownStair? }
// Entrada de pessoas (type "entrada"): porta, corredor, catraca e escada; sempre no térreo.
// ownStair (só no andar de cima): escada própria; sem ela, o acesso é pela escada das entradas.
// separate (só no andar de cima): fora do corredor de cima; acesso por uma entrada encostada nela.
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
  entrada: { label: "Entrada de pessoas", name: "Entrada", length: 3, depth: 5, floor: 0, color: "#2f55e4" },
};
export const ENTRANCE = { minLength: 3, maxLength: 8, minDepth: 5, maxDepth: 8 };
// Nome padrão do tipo (a entrada se chama só "Entrada"; o rótulo longo fica na lista de tipos).
export const defaultName = (type) => ROOM_TYPES[type]?.name ?? ROOM_TYPES[type]?.label;

const step = (v) => Math.round(v / ROOM.step) * ROOM.step;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, fallback) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : fallback);

export function normalizeRoom(raw = {}) {
  const type = ROOM_TYPES[raw.type] ? raw.type : "generica";
  const def = ROOM_TYPES[type];
  const name = typeof raw.name === "string" && raw.name.trim() ? [...raw.name.trim()].slice(0, ROOM.nameMax).join("") : defaultName(type);
  const entrance = type === "entrada";
  const floor = entrance ? 0 : raw.floor === 1 ? 1 : raw.floor === 0 ? 0 : def.floor && raw.floor === undefined ? def.floor : 0;
  const [minL, maxL, minD, maxD] = entrance ? [ENTRANCE.minLength, ENTRANCE.maxLength, ENTRANCE.minDepth, ENTRANCE.maxDepth] : [ROOM.minLength, ROOM.maxLength, ROOM.minDepth, ROOM.maxDepth];
  const room = {
    id: typeof raw.id === "string" ? raw.id : "",
    type,
    name,
    wall: raw.wall === "back" ? "back" : "front",
    x: Math.round(num(raw.x, 0) * 100) / 100,
    length: clamp(step(num(raw.length, def.length)), minL, maxL),
    depth: clamp(step(num(raw.depth, def.depth)), minD, maxD),
    floor,
  };
  // sala de cima salva antes da escada opcional (sem o campo) continua com a escada dela
  if (floor === 1) {
    room.ownStair = raw.ownStair !== false;
    room.separate = raw.separate === true; // fora do corredor de cima (acesso por uma entrada encostada)
  }
  return room;
}

// Sala crua do backup: confere os tipos antes de normalizar (para recusar arquivo estragado).
export const validRoom = (r) =>
  !!r && typeof r.id === "string" && typeof r.type === "string" && typeof r.name === "string" && (r.wall === "front" || r.wall === "back") && [r.x, r.length, r.depth].every(Number.isFinite) && (r.floor === 0 || r.floor === 1) && (r.ownStair === undefined || typeof r.ownStair === "boolean") && (r.separate === undefined || typeof r.separate === "boolean");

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
  const room = { id, type: t, name: defaultName(t), wall: wall === "back" ? "back" : "front", x, length: d.length, depth: d.depth, floor: d.floor };
  return d.floor === 1 ? { ...room, ownStair: false, separate: false } : room; // nova: sobe pela escada das entradas
}
