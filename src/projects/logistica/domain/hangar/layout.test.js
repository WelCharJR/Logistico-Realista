import test from "node:test";
import assert from "node:assert/strict";
import { emptySlots, normalizeLayout } from "./layout.js";

test("normalizeLayout: caixa com só o nome (sem código) não é apagada ao recarregar", () => {
  const slots = emptySlots().map((s, i) => (i === 0 ? { ...s, name: "Arruela", qty: 10 } : s));
  const out = normalizeLayout({ kanbans: [{ id: "K-01", x: 0, z: 0, slots }] });
  assert.equal(out.kanbans[0].slots[0].name, "Arruela");
  assert.equal(out.kanbans[0].slots[0].qty, 10);
});

test("normalizeLayout: formato antigo (items, sem slots) ainda vira caixas", () => {
  const out = normalizeLayout({ kanbans: [{ id: "K-01", x: 0, z: 0, items: [{ code: "DR-48", name: "Broca", qty: 3, unit: "un" }] }] });
  assert.equal(out.kanbans[0].slots[0].code, "DR-48");
  assert.equal(out.kanbans[0].items, undefined);
});
