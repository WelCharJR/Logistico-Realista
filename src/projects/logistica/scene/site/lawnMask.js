import { surfaceAt } from "../../domain/factory/siteSurfaces.js";
import { toLocal } from "../../domain/factory/pose.js";

// Máscara do gramado numa janela quadrada: cada célula vale 255 se o centro dela é gramado (nenhuma
// peça de terreno e a mais de 1 m de qualquer prédio) e 0 se não. Puro; alimenta a textura das
// folhas de grama. Linha = z, coluna = x, a partir de (cx - size/2, cz - size/2).
const FOLGA = 1; // metros de folga em volta do retângulo de cada prédio

function nearBuilding(factory, pt) {
  for (const b of factory.buildings ?? []) {
    const p = toLocal(b, pt);
    if (Math.abs(p.x) <= b.width / 2 + FOLGA && Math.abs(p.z) <= b.depth / 2 + FOLGA) return true;
  }
  return false;
}

export function lawnMask(factory, { cx, cz, size, cells }) {
  const out = new Uint8Array(cells * cells);
  const step = size / cells;
  const x0 = cx - size / 2;
  const z0 = cz - size / 2;
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const pt = { x: x0 + (i + 0.5) * step, z: z0 + (j + 0.5) * step };
      if (!surfaceAt(factory, pt) && !nearBuilding(factory, pt)) out[j * cells + i] = 255;
    }
  }
  return out;
}
