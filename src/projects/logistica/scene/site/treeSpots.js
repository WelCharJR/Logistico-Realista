import { surfaceAt } from "../../domain/factory/siteSurfaces.js";
import { surfacesOf } from "../../domain/factory/surfaces.js";
import { toLocal } from "../../domain/factory/pose.js";
import { rng } from "./fieldLayout.js";
import { buildingBounds } from "../../domain/factory/site.js";

// Onde plantar árvores: fileiras fechadas dos dois lados de cada rua (como nas fotos de Gavião
// Peixoto, copas quase encostando) e em volta dos estacionamentos, mais árvores soltas pelo gramado
// entre os prédios. Nada em cima de outra peça de terreno nem perto de prédio.
// Puro: devolve [{ x, z, scale, tint }].
// scatterArea: m² de gramado por árvore solta; scatterGap: distância mínima de uma árvore solta às outras.
export const TREES = { spacing: 7, gap: 6, clear: 5, max: 6000, scatterArea: 1800, scatterGap: 9, scatterMargin: 40 };

function nearBuilding(factory, pt) {
  for (const b of factory.buildings ?? []) {
    const p = toLocal(b, pt);
    if (Math.abs(p.x) <= b.width / 2 + TREES.clear && Math.abs(p.z) <= b.depth / 2 + TREES.clear) return true;
  }
  return false;
}

function* roadSides(s) {
  const pts = s.points ?? [];
  const n = s.closed ? pts.length : pts.length - 1;
  const off = s.width / 2 + TREES.gap;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 1) continue;
    const ux = (x1 - x0) / len;
    const uz = (z1 - z0) / len;
    for (let t = TREES.spacing / 2; t < len; t += TREES.spacing) {
      const cx = x0 + ux * t;
      const cz = z0 + uz * t;
      yield { x: cx - uz * off, z: cz + ux * off };
      yield { x: cx + uz * off, z: cz - ux * off };
    }
  }
}

function* rectRing(s) {
  const r = ((s.rotation ?? 0) * Math.PI) / 180;
  const c = Math.cos(r);
  const n = Math.sin(r);
  const hw = s.width / 2 + TREES.gap;
  const hd = s.depth / 2 + TREES.gap;
  const edges = [
    [-hw, -hd, hw, -hd],
    [hw, -hd, hw, hd],
    [hw, hd, -hw, hd],
    [-hw, hd, -hw, -hd],
  ];
  for (const [ax, az, bx, bz] of edges) {
    const len = Math.hypot(bx - ax, bz - az);
    for (let t = TREES.spacing / 2; t < len; t += TREES.spacing) {
      const lx = ax + ((bx - ax) * t) / len;
      const lz = az + ((bz - az) * t) / len;
      // de local (girado como o retângulo) para o mundo
      yield { x: s.x + lx * c + lz * n, z: s.z - lx * n + lz * c };
    }
  }
}

// Grade de vizinhança: árvore solta não cai em cima de outra (nem das fileiras).
function spacingGrid(cell) {
  const cells = new Map();
  const key = (x, z) => `${Math.floor(x / cell)}|${Math.floor(z / cell)}`;
  return {
    add(p) {
      const k = key(p.x, p.z);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(p);
    },
    near(p, d) {
      const cx = Math.floor(p.x / cell);
      const cz = Math.floor(p.z / cell);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) for (const q of cells.get(`${cx + i}|${cz + j}`) ?? []) if (Math.hypot(q.x - p.x, q.z - p.z) < d) return true;
      return false;
    },
  };
}

function scatter(factory, out, rand) {
  if (!factory.buildings?.length) return;
  const b = buildingBounds(factory);
  const m = TREES.scatterMargin;
  const [x0, x1, z0, z1] = [b.minX - m, b.maxX + m, b.minZ - m, b.maxZ + m];
  const want = Math.floor(((x1 - x0) * (z1 - z0)) / TREES.scatterArea);
  const grid = spacingGrid(TREES.scatterGap);
  out.forEach((p) => grid.add(p));
  for (let tries = 0, placed = 0; tries < want * 4 && placed < want && out.length < TREES.max; tries++) {
    const pt = { x: x0 + rand() * (x1 - x0), z: z0 + rand() * (z1 - z0) };
    if (grid.near(pt, TREES.scatterGap) || surfaceAt(factory, pt) || nearBuilding(factory, pt)) continue;
    const tree = { ...pt, scale: 1.1 + rand() * 0.5, tint: rand() };
    out.push(tree);
    grid.add(tree);
    placed++;
  }
}

export function treeSpots(factory, seed = 5, { scatter: withScatter = true } = {}) {
  const rand = rng(seed);
  const out = [];
  for (const s of surfacesOf(factory)) {
    const spots = s.kind === "road" && s.style !== "calcada" ? roadSides(s) : s.kind === "parking" ? rectRing(s) : null;
    if (!spots) continue;
    for (const pt of spots) {
      if (out.length >= TREES.max) return out;
      if (surfaceAt(factory, pt) || nearBuilding(factory, pt)) continue;
      out.push({ x: pt.x + (rand() - 0.5) * 2, z: pt.z + (rand() - 0.5) * 2, scale: 1.1 + rand() * 0.5, tint: rand() });
    }
  }
  if (withScatter) scatter(factory, out, rand);
  return out;
}
