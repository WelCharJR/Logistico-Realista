import test from "node:test";
import assert from "node:assert/strict";
import { addBrocario, clearBit, removeBrocario, renameBrocario, rotateBrocario, setBit } from "./brocarioEdits.js";

const empty = { kanbans: [], areas: [], paths: [] };
const one = () => addBrocario(empty, "Brocas", 1, 2);

test("brocário entra com id em sequência, nome padrão e na posição pedida", () => {
  const { id, layout } = one();
  assert.equal(id, "BRO-01");
  assert.equal(layout.brocarios.length, 1);
  assert.equal(layout.brocarios[0].name, "Brocas");
  assert.equal(layout.brocarios[0].x, 1);
  const second = addBrocario(layout, "  ");
  assert.equal(second.id, "BRO-02");
  assert.equal(second.layout.brocarios[1].name, "Novo brocário");
});

test("renomear, girar e remover mexem só no brocário pedido", () => {
  const { layout } = one();
  const two = addBrocario(layout, "B").layout;
  const named = renameBrocario(two, "BRO-01", "Brocas HSS");
  assert.deepEqual(named.brocarios.map((b) => b.name), ["Brocas HSS", "B"]);
  assert.equal(rotateBrocario(two, "BRO-01", -15).brocarios[0].rotation, 345);
  assert.deepEqual(removeBrocario(two, "BRO-01").brocarios.map((b) => b.id), ["BRO-02"]);
});

test("setBit grava a medida no furo certo e recusa o que não cabe na etiqueta", () => {
  const { layout } = one();
  const r = setBit(layout, "BRO-01", "11", { d: 4.8, l: 120 });
  assert.equal(r.error, undefined);
  const bit = r.layout.brocarios[0].bits.find((b) => b.id === "11");
  assert.deepEqual(bit, { id: "11", d: 4.8, l: 120 });
  assert.equal(r.layout.brocarios[0].bits.find((b) => b.id === "1").d, 2, "outro furo não muda");
  assert.equal(setBit(layout, "BRO-01", "3", { d: 20, l: 100 }).error, "medida");
  assert.equal(setBit(layout, "BRO-01", "3", { d: 0, l: 100 }).error, "medida");
  assert.equal(setBit(layout, "BRO-01", "99", { d: 4, l: 100 }).error, "furo");
  // comprimento fora da faixa é ajustado, não recusado
  assert.equal(setBit(layout, "BRO-01", "3", { d: 4, l: 999 }).layout.brocarios[0].bits[2].l, 300);
});

test("clearBit deixa o furo vazio sem apagar a posição", () => {
  const { layout } = one();
  const cleared = clearBit(layout, "BRO-01", "1");
  assert.deepEqual(cleared.brocarios[0].bits[0], { id: "1", d: null, l: null });
  assert.equal(cleared.brocarios[0].bits.length, 12);
});
