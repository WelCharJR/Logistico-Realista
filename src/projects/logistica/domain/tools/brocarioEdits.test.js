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
  assert.deepEqual(bit, { id: "11", d: 4.8, l: 120, s: null, t: "countersink" }); // o tipo do furo continua
  assert.equal(r.layout.brocarios[0].bits.find((b) => b.id === "1").d, 2.49, "outro furo não muda");
  assert.equal(setBit(layout, "BRO-01", "3", { d: 20, l: 100 }).error, "medida");
  assert.equal(setBit(layout, "BRO-01", "3", { d: 0, l: 100 }).error, "medida");
  assert.equal(setBit(layout, "BRO-01", "99", { d: 4, l: 100 }).error, "furo");
  // comprimento fora da faixa é ajustado, não recusado
  assert.equal(setBit(layout, "BRO-01", "3", { d: 4, l: 999 }).layout.brocarios[0].bits[2].l, 320);
});

test("clearBit deixa o furo vazio sem apagar a posição", () => {
  const { layout } = one();
  const cleared = clearBit(layout, "BRO-01", "1");
  assert.deepEqual(cleared.brocarios[0].bits[0], { id: "1", d: null, l: null, s: null, t: null });
  assert.equal(cleared.brocarios[0].bits.length, 12);
});

// --- revisão: tamanho, situação e em cima do pescador ---
import { mountOn, setBitState, setCols } from "./brocarioEdits.js";
import { removePescador } from "../pescador/pescadorEdits.js";
import { collisionAt } from "../hangar/placement.js";

const withPescador = () => ({ ...one().layout, pescadores: [{ id: "PE-01", name: "P", x: 6, z: 7, rotation: 180, boxes: [] }] });

test("setCols muda o número de furos e guarda as brocas dos furos que continuam", () => {
  const { layout } = one();
  const small = setCols(layout, "BRO-01", 4);
  assert.equal(small.brocarios[0].bits.length, 8);
  assert.equal(small.brocarios[0].bits[0].d, layout.brocarios[0].bits[0].d);
  const big = setCols(small, "BRO-01", 10);
  assert.equal(big.brocarios[0].bits.length, 20);
  assert.equal(big.brocarios[0].bits[19].d, null);
  assert.equal(setCols(layout, "BRO-01", 5), layout); // tamanho que não existe: nada muda
});

test("setBitState marca faltando ou quebrada e volta para ok", () => {
  const { layout } = one();
  const out = setBitState(layout, "BRO-01", "2", "falta");
  assert.equal(out.brocarios[0].bits[1].s, "falta");
  assert.equal(setBitState(out, "BRO-01", "2", null).brocarios[0].bits[1].s, null);
});

test("mountOn põe em cima do pescador, recusa armário ocupado e tira para o chão na frente dele", () => {
  const layout = withPescador();
  const up = mountOn(layout, "BRO-01", "PE-01");
  assert.equal(up.layout.brocarios[0].on, "PE-01");
  assert.equal(up.layout.brocarios[0].x, 6);
  const other = addBrocario(up.layout, "Outro").layout;
  assert.equal(mountOn(other, "BRO-02", "PE-01").error, "ocupado");
  const down = mountOn(up.layout, "BRO-01", null).layout.brocarios[0];
  assert.equal(down.on, null);
  assert.ok(Math.hypot(down.x - 6, down.z - 7) > 0.5); // fora do pé do armário
});

test("em cima do pescador não é obstáculo no chão; tirar o pescador deixa o brocário no lugar dele", () => {
  const up = mountOn(withPescador(), "BRO-01", "PE-01").layout;
  assert.equal(collisionAt({ id: "K-9", x: 1, z: 2 }, up, "kanban"), null); // onde o brocário estava antes
  const gone = removePescador(up, "PE-01").brocarios[0];
  assert.equal(gone.on, null);
  assert.equal(gone.x, 6);
});

test("brocário largo (10 colunas) ocupa mais chão", () => {
  const wide = setCols(one().layout, "BRO-01", 10); // em x = 1, z = 2; largura ~0,47 m
  assert.equal(collisionAt({ id: "G-9", x: 1.6, z: 2 }, { ...wide, cabinets: [] }, "cabinet")?.id, "BRO-01");
  assert.equal(collisionAt({ id: "G-9", x: 1.6, z: 2 }, { ...one().layout, cabinets: [] }, "cabinet"), null);
});

// Revisão final: o armário andou depois de receber o brocário; sem ele, o brocário fica onde o
// armário estava por último (não no lugar antigo), e o apagar do celular faz o mesmo.
test("tirar o pescador (PC ou celular): o brocário desce onde o armário está agora", async () => {
  const { removeItem, removeWithUndo } = await import("../hangar/items.js");
  const up = mountOn(withPescador(), "BRO-01", "PE-01").layout;
  const moved = { ...up, pescadores: [{ ...up.pescadores[0], x: 20, z: 21, rotation: 90 }] };
  for (const out of [removePescador(moved, "PE-01"), removeItem(moved, "PE-01"), removeWithUndo(moved, "PE-01").layout]) {
    const b = out.brocarios[0];
    assert.deepEqual([b.on, b.x, b.z, b.rotation], [null, 20, 21, 90]);
  }
});

// Tipos de broca: o tipo vai junto; sem comprimento, vem o de catálogo; #30 guarda 3,26 (não 3,3).
test("setBit com tipo: comprimento de catálogo e diâmetro com centésimos", () => {
  const { layout } = one();
  const r = setBit(layout, "BRO-01", "1", { d: 3.26, t: "ext6" }).layout.brocarios[0].bits[0];
  assert.deepEqual([r.d, r.l, r.t], [3.26, 152, "ext6"]);
  const j = setBit(clearBit(layout, "BRO-01", "1"), "BRO-01", "1", { d: 4, l: 0 }).layout.brocarios[0].bits[0]; // furo vazio: helicoidal
  assert.deepEqual([j.l, j.t], [75, "jobber"]);
});

test("setSize: mais fileiras guardam cada broca no mesmo lugar (fileira e coluna); fora da lista nada muda", async () => {
  const { setSize } = await import("./brocarioEdits.js");
  const { layout } = one();
  const before = layout.brocarios[0];
  const deep = setSize(layout, "BRO-01", { rows: 4 }).brocarios[0];
  assert.equal(deep.rows, 4);
  assert.equal(deep.bits.length, 24);
  assert.equal(deep.bits[7].d, before.bits[7].d); // furo 8 (fileira de trás) continua lá
  const wide = setSize(layout, "BRO-01", { cols: 8 }).brocarios[0];
  assert.equal(wide.bits[8].d, before.bits[6].d); // fileira de trás, 1ª coluna: era o furo 7, agora o 9
  assert.equal(wide.bits[6].d, null); // coluna nova da frente vem vazia
  assert.equal(setSize(layout, "BRO-01", { rows: 7 }), layout);
});
