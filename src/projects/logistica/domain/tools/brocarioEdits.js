// Edições do brocário sobre o layout do hangar (funções puras: layout -> layout novo).
// setBit devolve { layout } ou { error: "medida" | "furo" } quando a medida ou o furo não valem.
import { BROCARIO, emptyBrocario, holeIds, nextBrocarioId } from "./brocario.js";

const listOf = (layout) => layout.brocarios || [];
const withBrocario = (layout, id, fn) => ({ ...layout, brocarios: listOf(layout).map((b) => (b.id === id ? fn(b) : b)) });

export function addBrocario(layout, name, x = 0, z = 0) {
  const id = nextBrocarioId(listOf(layout));
  const brocario = emptyBrocario(id, String(name || "").trim() || "Novo brocário", x, z);
  return { id, layout: { ...layout, brocarios: [...listOf(layout), brocario] } };
}

export const renameBrocario = (layout, id, name) => withBrocario(layout, id, (b) => ({ ...b, name }));
export const rotateBrocario = (layout, id, delta) => withBrocario(layout, id, (b) => ({ ...b, rotation: ((b.rotation || 0) + delta + 360) % 360 }));
export const removeBrocario = (layout, id) => ({ ...layout, brocarios: listOf(layout).filter((b) => b.id !== id) });

// Coloca (ou troca) a broca do furo: d e l em mm. O comprimento fora da faixa é ajustado; o
// diâmetro fora da faixa é recusado (é o que a etiqueta mostra e o que define o furo).
export function setBit(layout, id, holeId, { d, l }) {
  if (!holeIds().includes(holeId)) return { error: "furo", layout };
  const dd = Number(d);
  if (!Number.isFinite(dd) || dd < BROCARIO.minD || dd > BROCARIO.maxD) return { error: "medida", layout };
  const ll = Number(l);
  const length = Number.isFinite(ll) && ll > 0 ? Math.min(BROCARIO.maxL, Math.max(BROCARIO.minL, ll)) : BROCARIO.defaultL;
  return { layout: withBrocario(layout, id, (b) => ({ ...b, bits: b.bits.map((bit) => (bit.id === holeId ? { ...bit, d: Math.round(dd * 10) / 10, l: Math.round(length) } : bit)) })) };
}

export const clearBit = (layout, id, holeId) =>
  withBrocario(layout, id, (b) => ({ ...b, bits: b.bits.map((bit) => (bit.id === holeId ? { ...bit, d: null, l: null } : bit)) }));
