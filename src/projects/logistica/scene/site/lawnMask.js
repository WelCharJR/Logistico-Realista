import { surfacePieces } from "../../domain/factory/siteSurfaces.js";
import { surfacesOf } from "../../domain/factory/surfaces.js";
import { toLocal } from "../../domain/factory/pose.js";

// Máscara do gramado numa janela quadrada: cada célula vale 255 se o centro dela é gramado (nenhuma
// peça de terreno e a mais de 1 m de qualquer prédio) e 0 se não. Puro; alimenta a textura das
// folhas de grama. Linha = z, coluna = x, a partir de (cx - size/2, cz - size/2).
// Rápida: começa toda gramado e cada pedaço (trecho de rua, retângulo, prédio) só testa as células
// da própria caixa (o jeito
// célula a célula, perguntando todas as peças, levava ~340 ms numa fábrica cheia e travava a tela).
const FOLGA = 1; // metros de folga em volta do retângulo de cada prédio

const nearBuilding = (b, pt) => {
  const p = toLocal(b, pt);
  return Math.abs(p.x) <= b.width / 2 + FOLGA && Math.abs(p.z) <= b.depth / 2 + FOLGA;
};

function buildingBox(b) {
  const r = Math.hypot(b.width, b.depth) / 2 + FOLGA;
  return { minX: b.x - r, maxX: b.x + r, minZ: b.z - r, maxZ: b.z + r };
}

export function lawnMask(factory, { cx, cz, size, cells }) {
  const out = new Uint8Array(cells * cells).fill(255);
  const step = size / cells;
  const x0 = cx - size / 2;
  const z0 = cz - size / 2;
  const pt = { x: 0, z: 0 };
  // células cujo centro cai na caixa: i em [ceil((min - x0)/step - 0.5), floor((max - x0)/step - 0.5)]
  const carve = (box, covers) => {
    const i0 = Math.max(0, Math.ceil((box.minX - x0) / step - 0.5));
    const i1 = Math.min(cells - 1, Math.floor((box.maxX - x0) / step - 0.5));
    const j0 = Math.max(0, Math.ceil((box.minZ - z0) / step - 0.5));
    const j1 = Math.min(cells - 1, Math.floor((box.maxZ - z0) / step - 0.5));
    for (let j = j0; j <= j1; j++) {
      pt.z = z0 + (j + 0.5) * step;
      for (let i = i0; i <= i1; i++) {
        const k = j * cells + i;
        if (!out[k]) continue;
        pt.x = x0 + (i + 0.5) * step;
        if (covers(pt)) out[k] = 0;
      }
    }
  };
  for (const s of surfacesOf(factory)) for (const { box, covers } of surfacePieces(s)) carve(box, covers);
  for (const b of factory.buildings ?? []) carve(buildingBox(b), (p) => nearBuilding(b, p));
  return out;
}
