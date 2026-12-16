// Tamanho do galpão: valores padrão, limites, predefinições e geometria derivada (bordas e docas).
// Altura das paredes (beiral) em passos de 0,5 m; sem altura (fábricas antigas) fica 8,5 m.
import { corners, floorItems, halfOf } from "./floorItems.js";

export const HALL_DEFAULT = { width: 60, depth: 44, height: 8.5 };
export const HALL_LIMITS = { width: [40, 300], depth: [30, 200], height: [6, 30] };
export const HALL_PRESETS = [
  { label: "Compacto", width: 60, depth: 44 },
  { label: "Médio", width: 80, depth: 56 },
  { label: "Grande", width: 100, depth: 70 },
  { label: "Extra", width: 140, depth: 90 },
];

const even = (n) => Math.ceil(n / 2) * 2;
const clamp = (n, [lo, hi]) => Math.min(hi, Math.max(lo, n));

const halfStep = (n) => Math.round(n * 2) / 2;

export function sanitizeHall(hall) {
  const pick = (value, key, round) => {
    const n = Number(value);
    return Number.isFinite(n) ? clamp(round(n), HALL_LIMITS[key]) : HALL_DEFAULT[key];
  };
  return { width: pick(hall?.width, "width", even), depth: pick(hall?.depth, "depth", even), height: pick(hall?.height, "height", halfStep) };
}

// Altura do portão de hangar: 2,3 m abaixo do beiral (6,2 m no hangar de 8,5 m), no máximo 14 m.
export const HANGAR_DOOR_MAX = 14;
export const hangarDoorHeight = (height) => Math.round(Math.min(HANGAR_DOOR_MAX, height - 2.3) * 100) / 100;

// Portões de hangar (folhas deslizantes) nas pontas do galpão (paredes esquerda e direita):
// ~66% da profundidade, deixando pelo menos 6 m de parede de cada lado.
export function hangarDoorWidth(depth) {
  return Math.max(16, Math.min(even(depth * 0.66), depth - 12));
}

// Bordas centradas na origem e portões nas pontas (gates.start = esquerda/minX, gates.end = direita/maxX).
// Entradas da logística (por onde os carrinhos trazem o material dos kanbans e pescadores): na parede
// de cada portão ligado, 0 a 2 por portão (docks), portas de 3 × 3 m a 1,5 m da borda do portão;
// com uma só, ela fica do lado de z negativo. Hangar sem portão não tem entrada.
export const LOGISTICS_DOOR = { w: 3, h: 3, gap: 1.5 };
export function hallBounds(hall, { gates, docks = 2 } = {}) {
  const { width, depth, height } = sanitizeHall(hall);
  const half = width / 2;
  const count = Number.isFinite(docks) ? Math.min(2, Math.max(0, Math.round(docks))) : 2;
  const g = { start: gates?.start ?? true, end: gates?.end ?? true };
  const hangarDoor = { width: hangarDoorWidth(depth), height: hangarDoorHeight(height) };
  const offset = hangarDoor.width / 2 + LOGISTICS_DOOR.gap + LOGISTICS_DOOR.w / 2;
  const sides = [-offset, offset].slice(0, count).filter((z) => Math.abs(z) + LOGISTICS_DOOR.w / 2 <= depth / 2 - 0.5);
  const logisticsDoors = [
    ...(g.start ? sides.map((z) => ({ wall: "left", z, w: LOGISTICS_DOOR.w, h: LOGISTICS_DOOR.h })) : []),
    ...(g.end ? sides.map((z) => ({ wall: "right", z, w: LOGISTICS_DOOR.w, h: LOGISTICS_DOOR.h })) : []),
  ];
  return { width, depth, height, minX: -half, maxX: half, minZ: -depth / 2, maxZ: depth / 2, gates: g, docks: count, logisticsDoors, hangarDoor };
}

// Faixas que nenhuma sala do térreo (nem escada) pode ocupar: 5 m a partir da parede da ponta, na
// frente de cada portão ligado e de cada entrada da logística, com 1 m a mais de cada lado do vão.
export const KEEP_CLEAR = { depth: 5, side: 1 };
export function entranceZones(b) {
  const zone = (wall, z, w) => {
    const x0 = wall === "left" ? b.minX : b.maxX - KEEP_CLEAR.depth;
    return { minX: x0, maxX: x0 + KEEP_CLEAR.depth, minZ: z - w / 2 - KEEP_CLEAR.side, maxZ: z + w / 2 + KEEP_CLEAR.side };
  };
  return [
    ...(b.gates.start ? [zone("left", 0, b.hangarDoor.width)] : []),
    ...(b.gates.end ? [zone("right", 0, b.hangarDoor.width)] : []),
    ...b.logisticsDoors.map((d) => zone(d.wall, d.z, d.w)),
  ];
}

// Paredes em corte, como numa maquete: a parede entre a câmera e o interior some (0), as outras
// ficam de pé (1). (dx, dz) é a direção horizontal para onde a câmera olha; vista de cima mostra tudo.
const WALL_NORMALS = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0] };
export function wallCutaway(side, dx, dz) {
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return 1;
  const [nx, nz] = WALL_NORMALS[side];
  return (nx * dx + nz * dz) / len < -0.35 ? 0 : 1;
}

// Menor galpão que ainda contém tudo o que foi posicionado (com folga para a estante e o contorno).
// Kanban com 3 m de folga (como sempre); os outros móveis pelos cantos de verdade, com o giro.
export function minHallFor(layout) {
  let x = 0,
    z = 0;
  floorItems(layout).forEach(([kind, o]) => {
    const at = { x: Number(o.x) || 0, z: Number(o.z) || 0 };
    if (kind === "kanban") {
      x = Math.max(x, Math.abs(at.x) + 3);
      z = Math.max(z, Math.abs(at.z) + 3);
      return;
    }
    corners({ ...at, rotation: Number(o.rotation) || 0, ...halfOf(kind, o) }).forEach((c) => {
      x = Math.max(x, Math.abs(c.x));
      z = Math.max(z, Math.abs(c.z));
    });
  });
  [...(layout.areas || []), ...(layout.paths || [])].forEach((shape) =>
    (shape.points || []).forEach((p) => {
      x = Math.max(x, Math.abs(p.x) + 1);
      z = Math.max(z, Math.abs(p.z) + 1);
    }),
  );
  // salas: cabem na parede com a folga das pontas; o hangar tem fundo para as duas faixas + 4 m
  (layout.rooms || []).forEach((r) => {
    // sala de cima: mais a largura da escada ao lado (1,2 m)
    x = Math.max(x, Math.abs(r.x) + r.length / 2 + 0.5 + (r.floor === 1 ? 1.2 : 0));
    z = Math.max(z, r.depth + 2);
  });
  return {
    width: clamp(even(2 * x), HALL_LIMITS.width),
    depth: clamp(even(2 * z), HALL_LIMITS.depth),
  };
}
