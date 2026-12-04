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

// Revisão final: editar ou remover uma ferramenta não pode empurrar outra para fora da gaveta.
test("editar ou remover nunca deixa outra ferramenta sem lugar (2000 gavetas sorteadas)", async () => {
  const { packDrawer } = await import("./drawerLayout.js");
  const { emptyCabinet } = await import("./cabinet.js");
  const types = [["furadeira", "compacta"], ["furadeira", "grande"], ["martelete", "grande"], ["parafusadeira", "compacta"], ["torquimetro", "unica"], ["chave-mandril", "unica"]];
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = () => types[Math.floor(rnd() * types.length)];
  let edits = 0;
  for (let trial = 0; trial < 2000; trial++) {
    const n = 3 + Math.floor(rnd() * 10);
    const c = emptyCabinet("G-01", "x");
    c.drawers[5].tools = Array.from({ length: n }, (_, i) => {
      const [type, size] = pick();
      return { id: "6-" + String(i + 1).padStart(2, "0"), type, size, code: "C" + i, name: "", out: null };
    });
    if (packDrawer(c.drawers[5]).overflow.length) continue;
    const layout = { cabinets: [c] };
    const target = c.drawers[5].tools[Math.floor(rnd() * n)].id;
    const [type, size] = pick();
    const r = updateTool(layout, "G-01", target, { type, size });
    if (!r.error) {
      edits++;
      assert.deepEqual(packDrawer(r.layout.cabinets[0].drawers[5]).overflow, [], "editar " + target);
    }
    const rm = removeTool(layout, "G-01", target);
    assert.deepEqual(packDrawer(rm.cabinets[0].drawers[5]).overflow, [], "remover " + target);
  }
  assert.ok(edits > 100);
});
