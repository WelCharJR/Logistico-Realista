import test from "node:test";
import assert from "node:assert/strict";
import { emptyPescador } from "./pescador.js";
import * as e from "./pescadorEdits.js";

const base = () => ({ kanbans: [], areas: [], paths: [], cabinets: [], pescadores: [] });
const fill = (layout, boxId, cellIds) => cellIds.reduce((l, c) => e.setCell(l, "PE-01", boxId, c, { name: "x" + c, code: "c" + c }), layout);
const one = () => e.addPescador(base(), "Linha").layout;

test("criar: nome padrão e próximo código", () => {
  const a = e.addPescador(base(), "  ", 2, 3);
  assert.equal(a.id, "PE-01");
  assert.deepEqual([a.layout.pescadores[0].name, a.layout.pescadores[0].x, a.layout.pescadores[0].z], ["Novo pescador", 2, 3]);
  assert.equal(e.addPescador(a.layout, "B").id, "PE-02");
  assert.equal(e.findPescador(a.layout, "PE-01").name, "Novo pescador");
  assert.equal(e.findPescador(a.layout, "PE-99"), null);
});

test("pôr caixa: sempre no topo, até 20", () => {
  const r = e.addBox(one(), "PE-01");
  const boxes = r.layout.pescadores[0].boxes;
  assert.deepEqual([boxes.length, boxes.at(-1).id, boxes.at(-1).perSide], [11, "11", 5]);
  let l = one();
  for (let i = 0; i < 10; i++) l = e.addBox(l, "PE-01").layout;
  assert.deepEqual(e.addBox(l, "PE-01"), { error: "max" });
});

test("tirar caixa de cima: conta o que se perde; as de baixo não mudam; mínimo 1", () => {
  const l = fill(fill(one(), "10", ["A1", "B3"]), "2", ["A2"]);
  const r = e.removeTopBox(l, "PE-01");
  assert.equal(r.lost, 2);
  const boxes = r.layout.pescadores[0].boxes;
  assert.equal(boxes.length, 9);
  assert.deepEqual(boxes[1], l.pescadores[0].boxes[1]);
  let m = one();
  for (let i = 0; i < 9; i++) m = e.removeTopBox(m, "PE-01").layout;
  assert.deepEqual(e.removeTopBox(m, "PE-01"), { error: "min" });
});

test("formato: diminuir conta o que some e guarda o resto; aumentar cria vazias", () => {
  const l = fill(one(), "3", ["A1", "A4", "B5"]);
  const r = e.setBoxFormat(l, "PE-01", "3", 3);
  assert.equal(r.lost, 2);
  const box = r.layout.pescadores[0].boxes[2];
  assert.deepEqual(box.cells.map((c) => c.id), ["A1", "A2", "A3", "B1", "B2", "B3"]);
  assert.equal(box.cells[0].name, "xA1");
  const g = e.setBoxFormat(l, "PE-01", "3", 7);
  assert.equal(g.lost, 0);
  const big = g.layout.pescadores[0].boxes[2];
  assert.deepEqual([big.perSide, big.cells.length, big.cells.find((c) => c.id === "A6").name], [7, 14, ""]);
  assert.equal(e.setBoxFormat(l, "PE-01", "3", 99).layout.pescadores[0].boxes[2].perSide, 8);
});

test("caixinha: textos aparados, código em maiúsculas; limpar", () => {
  const l = e.setCell(one(), "PE-01", "1", "A2", { name: " Arruela ", code: "an960-10 " });
  assert.deepEqual(l.pescadores[0].boxes[0].cells[1], { id: "A2", name: "Arruela", code: "AN960-10" });
  const c = e.setCell(l, "PE-01", "1", "A2", { name: "", code: "" });
  assert.deepEqual(c.pescadores[0].boxes[0].cells[1], { id: "A2", name: "", code: "" });
  assert.equal(e.filledCount(l.pescadores[0].boxes[0]), 1);
});

test("girar, renomear e apagar", () => {
  const l = e.addPescador(one(), "B").layout;
  assert.equal(e.rotatePescador(l, "PE-01", -90).pescadores[0].rotation, 270);
  assert.equal(e.renamePescador(l, "PE-01", "Novo").pescadores[0].name, "Novo");
  assert.deepEqual(e.removePescador(l, "PE-01").pescadores.map((p) => p.id), ["PE-02"]);
});

test("frase da confirmação", () => {
  assert.equal(e.lossQuestion("3", 2), "A caixa 3 tem 2 caixinhas preenchidas que serão apagadas. Continuar?");
  assert.equal(e.lossQuestion("3", 1), "A caixa 3 tem 1 caixinha preenchida que será apagada. Continuar?");
});

test("emptyPescador continua sendo a base", () => assert.equal(emptyPescador("PE-01", "x").boxes.length, 10));
