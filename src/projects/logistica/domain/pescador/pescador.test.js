import test from "node:test";
import assert from "node:assert/strict";
import { PESCADOR, cellIds, emptyBox, emptyPescador, nextPescadorId, normalizePescador, pescadorHeight, validPescador } from "./pescador.js";

test("armário novo: 10 caixas de baixo para cima, cada uma 2 × 5 vazia", () => {
  const p = emptyPescador("PE-01", "x");
  assert.equal(p.boxes.length, 10);
  assert.deepEqual(p.boxes.map((b) => b.id), ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
  assert.deepEqual(p.boxes[0].cells.map((c) => c.id), ["A1", "A2", "A3", "A4", "A5", "B1", "B2", "B3", "B4", "B5"]);
  assert.ok(p.boxes.every((b) => b.sides === 2 && b.perSide === 5 && b.cells.every((c) => c.name === "" && c.code === "")));
  assert.deepEqual([p.x, p.z, p.rotation], [0, 0, 0]);
});

test("próximo código livre e ids das caixinhas", () => {
  assert.equal(nextPescadorId([{ id: "PE-01" }, { id: "PE-03" }]), "PE-02");
  assert.equal(nextPescadorId([]), "PE-01");
  assert.deepEqual(cellIds(3), ["A1", "A2", "A3", "B1", "B2", "B3"]);
  assert.equal(emptyBox("4", 3).cells.length, 6);
});

test("normaliza: caixa pela posição, formato limitado, caixinhas completas e aparadas", () => {
  const p = normalizePescador({ id: "PE-01", name: "a", x: 1, z: 2, boxes: [{ id: "9", perSide: 99, cells: [{ id: "B2", name: " Arruela ", code: "AN960" }, { id: "Z9", name: "lixo" }] }] });
  assert.equal(p.boxes.length, 1);
  const box = p.boxes[0];
  assert.deepEqual([box.id, box.sides, box.perSide, box.cells.length], ["1", 2, 8, 16]);
  assert.deepEqual(box.cells.find((c) => c.id === "B2"), { id: "B2", name: "Arruela", code: "AN960" });
  assert.equal(box.cells.some((c) => c.id === "Z9"), false);
  assert.equal(normalizePescador({ id: "PE-02", name: "", x: 0, z: 0 }).boxes.length, 10);
  assert.equal(normalizePescador({ id: "PE-03", name: "", x: 0, z: 0, boxes: [{ perSide: 1 }] }).boxes[0].perSide, 3);
});

test("valida dados crus (backup)", () => {
  const good = emptyPescador("PE-01", "a");
  assert.equal(validPescador(good), true);
  assert.equal(validPescador({ ...good, boxes: [] }), false);
  assert.equal(validPescador({ ...good, boxes: Array.from({ length: 21 }, (_, i) => emptyBox(String(i + 1))) }), false);
  assert.equal(validPescador({ ...good, boxes: undefined }), false);
  assert.equal(validPescador({ ...good, x: NaN }), false);
  assert.equal(validPescador({ ...good, boxes: [{ id: "1" }] }), false);
  assert.equal(validPescador(null), false);
});

test("altura acompanha o número de caixas", () => {
  assert.ok(Math.abs(pescadorHeight(10) - (PESCADOR.feet + PESCADOR.floor + 5 * (PESCADOR.boxH + PESCADOR.gap) + PESCADOR.headroom + PESCADOR.top)) < 1e-9);
  assert.equal(pescadorHeight(9), pescadorHeight(10)); // 9 caixas ainda ocupam 5 prateleiras
  assert.ok(pescadorHeight(20) > pescadorHeight(10));
});
