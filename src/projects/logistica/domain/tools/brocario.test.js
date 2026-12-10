import test from "node:test";
import assert from "node:assert/strict";
import { BROCARIO, bitLabel, bitText, emptyBrocario, holes, holeSpot, holeIds, normalizeBrocario, validBrocario } from "./brocario.js";

test("caixa nova: 12 furos, medidas comuns e dois furos vazios", () => {
  const b = emptyBrocario("BRO-01", "Brocas linha 3", 2, 3);
  assert.equal(b.bits.length, holes);
  assert.equal(b.bits.filter((x) => x.d).length, 10);
  assert.deepEqual(b.bits.slice(-2).map((x) => x.d), [null, null]);
  assert.equal(b.x, 2);
  assert.equal(b.rotation, 0);
  assert.ok(validBrocario(b));
});

test("furos em duas fileiras: a fileira 1 fica atrás e a etiqueta à frente do furo", () => {
  const first = holeSpot("1");
  const last = holeSpot("12");
  assert.ok(first.z > 0 && last.z < 0);
  assert.ok(first.x < last.x);
  assert.equal(holeIds().length, holes);
  assert.ok(holeSpot("1").x > -BROCARIO.w / 2);
});

test("etiqueta mostra diâmetro e comprimento", () => {
  assert.equal(bitLabel(4.8, 120), "4,8 × 120");
  assert.equal(bitText(4, 75), "Ø4 mm · 75 mm");
  assert.equal(bitLabel(null, null), "");
  assert.equal(bitText(null, null), "vazio");
});

test("normalizar completa furos faltantes e limita as medidas", () => {
  const n = normalizeBrocario({ id: "BRO-02", name: "B", x: "3", z: 1, bits: [{ id: "1", d: 4.8, l: 120 }, { id: "2", d: 99, l: 10 }] });
  assert.equal(n.bits.length, holes);
  assert.deepEqual(n.bits[0], { id: "1", d: 4.8, l: 120 });
  assert.deepEqual(n.bits[1], { id: "2", d: BROCARIO.maxD, l: BROCARIO.minL });
  assert.deepEqual(n.bits[2], { id: "3", d: null, l: null });
  assert.equal(n.x, 0, "texto não vira número");
  assert.equal(n.z, 1);
});

test("backup cru: recusa furo a menos, medida fora da faixa e id repetido", () => {
  const good = emptyBrocario("BRO-01", "A", 0, 0);
  assert.ok(validBrocario(good));
  assert.ok(!validBrocario({ ...good, bits: good.bits.slice(0, 11) }));
  assert.ok(!validBrocario({ ...good, bits: good.bits.map((b, i) => (i ? b : { ...b, d: 20 })) }));
  assert.ok(!validBrocario({ ...good, bits: good.bits.map((b, i) => (i ? b : { ...b, id: "2" })) }));
  assert.ok(!validBrocario({ ...good, x: "1" }));
});
