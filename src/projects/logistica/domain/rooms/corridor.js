// Andar de cima: a passarela que liga a escada das entradas às salas de cima da mesma parede
// (calculada, não editável) e o acesso de cada sala de cima. Tudo em retângulos do chão do hangar.
import { isEntrance } from "./entrances.js";
import { overlap, roomRect } from "./rect.js";
import { entranceZones } from "../hangar/hallSize.js";

export const BALCONY = 1.2; // largura da passarela (e da varanda de hoje)
const COLUMN = 0.3;
const SPAN = 6; // vão máximo entre colunas

// Uma passarela por parede comprida que tem sala de cima e entrada: cobre todas elas em x e fica na
// frente da mais funda (de depth a depth + 1,2 m a partir da parede).
export function upperCorridors(rooms = [], _b) {
  const out = [];
  for (const wall of ["back", "front"]) {
    const ups = rooms.filter((r) => r.wall === wall && r.floor === 1);
    const ents = rooms.filter((r) => r.wall === wall && isEntrance(r));
    if (!ups.length || !ents.length) continue;
    const all = [...ups, ...ents];
    out.push({
      wall,
      minX: Math.min(...all.map((r) => r.x - r.length / 2)),
      maxX: Math.max(...all.map((r) => r.x + r.length / 2)),
      depth: Math.max(...all.map((r) => r.depth)),
    });
  }
  return out;
}

// Faixa da passarela no chão (z) — a borda de dentro é onde ficam as colunas.
export function corridorBand(c, b) {
  return c.wall === "back" ? { minZ: b.minZ + c.depth, maxZ: b.minZ + c.depth + BALCONY } : { minZ: b.maxZ - c.depth - BALCONY, maxZ: b.maxZ - c.depth };
}

// Colunas na borda de dentro, a cada ≤ 6 m e nas pontas; pulam onde uma sala do térreo (ou entrada)
// chega até a passarela por baixo e as faixas livres dos portões e entradas da logística.
export function corridorColumns(rooms = [], b) {
  const zones = entranceZones(b);
  const out = [];
  for (const c of upperCorridors(rooms, b)) {
    const band = corridorBand(c, b);
    const [z0, z1] = c.wall === "back" ? [band.maxZ - COLUMN, band.maxZ] : [band.minZ, band.minZ + COLUMN];
    // sala do térreo que chega até a passarela: segura a laje (sem coluna) e não pode ter coluna dentro
    const holders = rooms.filter((r) => r.wall === c.wall && r.floor === 0 && r.depth > c.depth).map((r) => roomRect(r, b));
    const owners = rooms.filter((r) => r.wall === c.wall && (r.floor === 1 || isEntrance(r)));
    const from = c.minX + COLUMN / 2,
      to = c.maxX - COLUMN / 2;
    const n = Math.max(1, Math.ceil((to - from) / SPAN));
    for (let i = 0; i <= n; i++) {
      const x = from + ((to - from) * i) / n;
      const rect = { minX: x - COLUMN / 2, maxX: x + COLUMN / 2, minZ: z0, maxZ: z1 };
      if (holders.some((h) => x > h.minX && x < h.maxX) || zones.some((z) => overlap(z, rect))) continue;
      const owner = owners.reduce((best, r) => (Math.abs(r.x - x) < Math.abs(best.x - x) ? r : best));
      out.push({ ownerId: owner.id, rect });
    }
  }
  return out;
}

// Sala de cima tem acesso: escada própria ou entrada na mesma parede (sobe pela escada dela).
export const upperAccess = (room, rooms = []) => room.ownStair !== false || rooms.some((r) => isEntrance(r) && r.wall === room.wall);
