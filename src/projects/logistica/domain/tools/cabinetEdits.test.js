import test from "node:test";
import assert from "node:assert/strict";
import { addCabinet, addTool, updateTool, removeTool, checkOut, checkIn, calibrate, renameCabinet, rotateCabinet, removeCabinet, findTool } from "./cabinetEdits.js";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const base = () => ({ kanbans: [], areas: [], paths: [], cabinets: [] });

test("addCabinet gera G-01, depois G-02", () => {
  const a = addCabinet(base(), "Linha 3");
  assert.equal(a.id, "G-01");
  const b = addCabinet(a.layout, "");
  assert.equal(b.id, "G-02");
  assert.equal(b.layout.cabinets[1].name, "Novo gaveteiro");
  assert.equal(b.layout.cabinets[1].drawers.length, 7);
});

test("addTool: ids por gaveta, torquímetro nasce com 180 dias, recusa alta e cheia", () => {
  let { layout } = addCabinet(base(), "A");
  const r = addTool(layout, "G-01", "1", { type: "torquimetro", code: "TQ-1", name: "Torquímetro" });
  assert.equal(r.toolId, "1-01");
  const t = findTool(r.layout, "G-01", "1-01").tool;
  assert.equal(t.calibrationDays, 180);
  assert.equal(t.calibratedAt, null);
  assert.equal(t.out, null);
  assert.deepEqual(addTool(r.layout, "G-01", "1", { type: "furadeira", size: "grande", code: "F" }), { error: "alta" });
  layout = r.layout;
  let last;
  for (let i = 0; i < 40; i++) {
    last = addTool(layout, "G-01", "6", { type: "furadeira", size: "grande", code: "F" + i });
    if (last.error) break;
    layout = last.layout;
  }
  assert.deepEqual(last, { error: "cheia" });
  assert.equal(addTool(layout, "G-01", "2", { type: "furadeira", size: "compacta", code: "FC" }).toolId, "2-01");
});

test("saída, devolução, calibração e edição", () => {
  let { layout } = addCabinet(base(), "A");
  layout = addTool(layout, "G-01", "1", { type: "torquimetro", code: "TQ-1", name: "T" }).layout;
  layout = checkOut(layout, "G-01", "1-01", " J. Silva ", NOW);
  assert.deepEqual(findTool(layout, "G-01", "1-01").tool.out, { who: "J. Silva", since: new Date(NOW).toISOString() });
  assert.equal(checkOut(layout, "G-01", "1-01", "   ", NOW), layout, "sem nome não registra");
  layout = checkIn(layout, "G-01", "1-01");
  assert.equal(findTool(layout, "G-01", "1-01").tool.out, null);
  layout = calibrate(layout, "G-01", "1-01", NOW);
  assert.equal(findTool(layout, "G-01", "1-01").tool.calibratedAt, new Date(NOW).toISOString());
  const up = updateTool(layout, "G-01", "1-01", { code: "TQ-9", calibrationDays: "90" });
  assert.equal(findTool(up.layout, "G-01", "1-01").tool.code, "TQ-9");
  assert.equal(findTool(up.layout, "G-01", "1-01").tool.calibrationDays, 90);
  assert.deepEqual(updateTool(up.layout, "G-01", "1-01", { type: "martelete", size: "grande" }), { error: "alta" });
  layout = removeTool(up.layout, "G-01", "1-01");
  assert.equal(findTool(layout, "G-01", "1-01"), null);
});

test("renomear, girar e remover gaveteiro", () => {
  let { layout } = addCabinet(base(), "A");
  layout = renameCabinet(layout, "G-01", "Linha 5");
  layout = rotateCabinet(layout, "G-01", -15);
  assert.deepEqual([layout.cabinets[0].name, layout.cabinets[0].rotation], ["Linha 5", 345]);
  assert.equal(removeCabinet(layout, "G-01").cabinets.length, 0);
});
