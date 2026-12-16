// Quem ocupa o chão do hangar e com que meia-medida. Uma lista só para colisão, salas e tamanho
// mínimo do galpão (antes cada um montava a sua e elas divergiam). Sem Three.js.
import { BOARD, CABINET, isBoard } from "../tools/cabinet.js";
import { BROCARIO, sizeOf } from "../tools/brocario.js";
import { PESCADOR } from "../pescador/pescador.js";

export const PLACE = { rackHalfX: 2.8, rackHalfZ: 0.85, snap: 0.35, gap: 0.1 };

// Cantos do retângulo (graus no mesmo sentido do rotation.y das estantes).
export function corners({ x, z, rotation = 0, halfX = PLACE.rackHalfX, halfZ = PLACE.rackHalfZ }) {
  const r = (rotation * Math.PI) / 180,
    cos = Math.cos(r),
    sin = Math.sin(r);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const lx = a * halfX,
      lz = b * halfZ;
    return { x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos };
  });
}

// Meia-medida de cada tipo de objeto no chão do hangar.
export const HALF = {
  kanban: { halfX: PLACE.rackHalfX, halfZ: PLACE.rackHalfZ },
  cabinet: { halfX: CABINET.w / 2, halfZ: CABINET.d / 2 },
  brocario: { halfX: BROCARIO.w / 2, halfZ: BROCARIO.d / 2 },
  pescador: { halfX: PESCADOR.w / 2, halfZ: PESCADOR.d / 2 },
};

// Meia-medida deste objeto: o brocário alarga com as colunas de furos.
// O quadro de ferramentas é um "cabinet" com outro tamanho (o é o dado ou o userData da malha).
export const halfOf = (kind, o) => (kind === "brocario" && o?.cols ? sizeOf(o) : kind === "cabinet" && isBoard(o) ? BOARD.half : HALF[kind]);

// [kind, objeto] de tudo o que está no chão; o brocário em cima do pescador não ocupa chão.
export const floorItems = (layout) => [
  ...(layout.kanbans || []).map((o) => ["kanban", o]),
  ...(layout.cabinets || []).map((o) => ["cabinet", o]),
  ...(layout.brocarios || []).filter((o) => !o.on).map((o) => ["brocario", o]),
  ...(layout.pescadores || []).map((o) => ["pescador", o]),
];
