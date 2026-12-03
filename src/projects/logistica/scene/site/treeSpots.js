import { surfaceAt } from "../../domain/factory/siteSurfaces.js";
import { surfacesOf } from "../../domain/factory/surfaces.js";
import { toLocal } from "../../domain/factory/pose.js";
import { rng } from "./fieldLayout.js";

// Onde plantar árvores: fileiras dos dois lados de cada rua (como nas fotos de Gavião Peixoto) e em
// volta dos estacionamentos. Nada em cima de outra peça de terreno nem perto de prédio.
// Puro: devolve [{ x, z, scale, tint }].
export const TREES = { spacing: 13, gap: 6, clear: 5, max: 5000 };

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

export function treeSpots(factory, seed = 5) {
  const rand = rng(seed);
  const out = [];
  for (const s of surfacesOf(factory)) {
    const spots = s.kind === "road" ? roadSides(s) : s.kind === "parking" ? rectRing(s) : null;
    if (!spots) continue;
    for (const pt of spots) {
      if (out.length >= TREES.max) return out;
      if (surfaceAt(factory, pt) || nearBuilding(factory, pt)) continue;
      out.push({ x: pt.x + (rand() - 0.5) * 2, z: pt.z + (rand() - 0.5) * 2, scale: 0.8 + rand() * 0.5, tint: rand() });
    }
  }
  return out;
}
