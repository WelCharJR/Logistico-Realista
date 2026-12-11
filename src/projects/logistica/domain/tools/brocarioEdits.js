import { standardLength, typeOf } from "./bitTypes.js";
// Edições do brocário sobre o layout do hangar (funções puras: layout -> layout novo).
// setBit devolve { layout } ou { error: "medida" | "furo" } quando a medida ou o furo não valem.
import { BIT_STATES, BROCARIO, emptyBrocario, holeIds, nextBrocarioId } from "./brocario.js";
import { PESCADOR } from "../pescador/pescador.js";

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
export function setBit(layout, id, holeId, { d, l, t }) {
  if (!holeIds(listOf(layout).find((b) => b.id === id)?.cols).includes(holeId)) return { error: "furo", layout };
  const dd = Number(d);
  if (!Number.isFinite(dd) || dd < BROCARIO.minD || dd > BROCARIO.maxD) return { error: "medida", layout };
  const ll = Number(l);
  const type = typeOf(t ?? listOf(layout).find((b) => b.id === id)?.bits.find((bit) => bit.id === holeId)?.t);
  const length = Number.isFinite(ll) && ll > 0 ? Math.min(BROCARIO.maxL, Math.max(BROCARIO.minL, ll)) : standardLength(type, dd).l;
  // centésimos: as brocas numeradas da rebitagem (#30 = 3,26 mm) não podem virar 3,3
  return { layout: withBrocario(layout, id, (b) => ({ ...b, bits: b.bits.map((bit) => (bit.id === holeId ? { ...bit, d: Math.round(dd * 100) / 100, l: Math.round(length), t: type, s: bit.s ?? null } : bit)) })) };
}

export const clearBit = (layout, id, holeId) =>
  withBrocario(layout, id, (b) => ({ ...b, bits: b.bits.map((bit) => (bit.id === holeId ? { ...bit, d: null, l: null, s: null, t: null } : bit)) }));

// Furos por fileira (4, 6, 8 ou 10): as brocas dos furos que continuam ficam; os novos vêm vazios.
export function setCols(layout, id, cols) {
  if (!BROCARIO.colsOptions.includes(cols)) return layout;
  return withBrocario(layout, id, (b) => ({ ...b, cols, bits: holeIds(cols).map((hid) => b.bits.find((bit) => bit.id === hid) || { id: hid, d: null, l: null, s: null, t: null }) }));
}

// Situação da broca: "falta", "quebrada" ou null (ok).
export const setBitState = (layout, id, holeId, s) =>
  withBrocario(layout, id, (b) => ({ ...b, bits: b.bits.map((bit) => (bit.id === holeId ? { ...bit, s: s in BIT_STATES ? s : null } : bit)) }));

// Põe em cima do armário pescador (um brocário por armário) ou, com null, tira para o chão logo à
// frente do armário. Devolve { layout } ou { error: "ocupado" | "armario", layout }.
export function mountOn(layout, id, pescadorId) {
  const b = listOf(layout).find((x) => x.id === id);
  if (!b) return { error: "brocario", layout };
  if (!pescadorId) {
    const p = (layout.pescadores || []).find((x) => x.id === b.on);
    if (!p) return { layout: withBrocario(layout, id, (x) => ({ ...x, on: null })) };
    const a = ((p.rotation || 0) * Math.PI) / 180;
    const ahead = PESCADOR.d / 2 + BROCARIO.d / 2 + 0.35; // na frente das portas
    return { layout: withBrocario(layout, id, (x) => ({ ...x, on: null, x: p.x + Math.sin(a) * ahead, z: p.z + Math.cos(a) * ahead, rotation: p.rotation || 0 })) };
  }
  const p = (layout.pescadores || []).find((x) => x.id === pescadorId);
  if (!p) return { error: "armario", layout };
  if (listOf(layout).some((x) => x.id !== id && x.on === pescadorId)) return { error: "ocupado", layout };
  return { layout: withBrocario(layout, id, (x) => ({ ...x, on: pescadorId, x: p.x, z: p.z, rotation: p.rotation || 0 })) };
}
