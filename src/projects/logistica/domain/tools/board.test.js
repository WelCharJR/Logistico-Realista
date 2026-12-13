import test from "node:test";
import assert from "node:assert/strict";
import { BOARD, areaName, isBoard, normalizeCabinet, validCabinet } from "./cabinet.js";
import { addCabinet, addTool, updateTool } from "./cabinetEdits.js";
import { canAdd, packDrawer } from "./drawerLayout.js";
import { halfOf, collisionAt } from "../hangar/placement.js";
import { readBackup } from "../factory/backup.js";

const empty = { kanbans: [], cabinets: [], areas: [], paths: [] };

test("quadro: nasce com id Q-NN, o quadro e a prateleira, e não mistura a numeração com os gaveteiros", () => {
  let r = addCabinet(empty, "", 0, 0);
  r = addCabinet(r.layout, "", 3, 0, "quadro");
  assert.equal(r.id, "Q-01");
  const q = r.layout.cabinets.find((c) => c.id === "Q-01");
  assert.ok(isBoard(q));
  assert.equal(q.name, "Novo quadro");
  assert.deepEqual(q.drawers.map((d) => [d.id, d.depth]), [["quadro", "quadro"], ["prateleira", "prateleira"]]);
  assert.ok(validCabinet(q));
  assert.equal(areaName("prateleira"), "Prateleira");
  assert.equal(areaName("3"), "Gaveta 3");
});

test("quadro: normalizar mantém o modelo e as duas áreas (e as ferramentas delas)", () => {
  const raw = { id: "Q-01", name: "Q", x: 1, z: 2, model: "quadro", drawers: [{ id: "quadro", tools: [{ id: "quadro-01", type: "torquimetro" }] }] };
  const n = normalizeCabinet(raw);
  assert.equal(n.model, "quadro");
  assert.equal(n.drawers.length, 2);
  assert.equal(n.drawers[0].tools[0].type, "torquimetro");
  assert.equal(normalizeCabinet({ ...raw, model: undefined }).drawers.length, 7); // sem modelo: gaveteiro
});

test("quadro: a caixa de estampos só vai na prateleira; pendura as ferramentas novas de mão", () => {
  let { layout } = addCabinet(empty, "", 0, 0, "quadro");
  assert.deepEqual(addTool(layout, "Q-01", "quadro", { type: "caixa-estampos" }), { error: "prateleira" });
  const shelf = addTool(layout, "Q-01", "prateleira", { type: "caixa-estampos" });
  assert.ok(shelf.layout);
  for (const type of ["martelo-borracha", "tesoura-chapa", "alicate-hilok", "torquimetro", "furadeira"]) {
    const r = addTool(layout, "Q-01", "quadro", { type, code: type });
    assert.ok(r.layout, type);
    layout = r.layout;
  }
  const face = layout.cabinets[0].drawers[0];
  const { spots, overflow } = packDrawer(face);
  assert.equal(overflow.length, 0);
  // tudo dentro do painel (com margem)
  for (const s of spots) assert.ok(Math.abs(s.x) + s.w / 2 <= BOARD.area.quadro.w / 2 && Math.abs(s.z) + s.d / 2 <= BOARD.area.quadro.d / 2);
  // trocar uma pendurada para caixa de estampos é recusado
  assert.deepEqual(updateTool(layout, "Q-01", face.tools[0].id, { type: "caixa-estampos" }), { error: "prateleira" });
  assert.deepEqual(canAdd(face, { type: "furadeira", size: "grande" }).ok, true);
});

test("quadro: ocupa a medida dele no chão (colisão e arraste)", () => {
  const { layout } = addCabinet(empty, "", 0, 0, "quadro");
  assert.deepEqual(halfOf("cabinet", layout.cabinets[0]), BOARD.half);
  assert.deepEqual(collisionAt({ id: "G-09", x: 1.0, z: 0 }, layout, "cabinet"), { kind: "cabinet", id: "Q-01" }); // gaveteiro de 1,1 m entrando 25 cm no pé do quadro
  assert.equal(collisionAt({ id: "G-09", x: 1.3, z: 0 }, layout, "cabinet"), null); // afastado o bastante: livre
});

test("quadro: backup com quadro é válido", () => {
  const { layout } = addCabinet(empty, "", 0, 0, "quadro");
  const backup = { format: "logistica-fabrica", version: 2, factory: { version: 2, site: {}, buildings: [{ id: "H1", type: "hangar", content: { ...layout, kanbans: [] } }] } };
  const restored = readBackup(backup);
  assert.ok(restored);
});

test("quadro: arrastar guarda o lugar; as outras não pulam e as novas vão para um lugar livre", async () => {
  const { placeTool } = await import("./cabinetEdits.js");
  const { boardSpots, fitsAt } = await import("./drawerLayout.js");
  let { layout } = addCabinet(empty, "", 0, 0, "quadro");
  for (const code of ["A", "B", "C"]) layout = addTool(layout, "Q-01", "quadro", { type: "martelo-borracha", code }).layout;
  const before = boardSpots(layout.cabinets[0].drawers[0]).spots;
  const [a, b] = layout.cabinets[0].drawers[0].tools;
  // em cima de outra: recusado
  const onB = before.find((s) => s.toolId === b.id);
  assert.deepEqual(placeTool(layout, "Q-01", a.id, { x: onB.x, z: onB.z }), { error: "ocupado" });
  // fora do quadro: recusado
  assert.deepEqual(placeTool(layout, "Q-01", a.id, { x: 0, z: 0.9 }), { error: "ocupado" });
  // lá embaixo, livre
  layout = placeTool(layout, "Q-01", a.id, { x: 0.2, z: 0.5 }).layout;
  const area = layout.cabinets[0].drawers[0];
  const after = boardSpots(area).spots;
  assert.deepEqual([after.find((s) => s.toolId === a.id).x, after.find((s) => s.toolId === a.id).z], [0.2, 0.5]);
  for (const s of before.filter((s) => s.toolId !== a.id)) {
    const now = after.find((x) => x.toolId === s.toolId);
    assert.ok(Math.abs(now.x - s.x) < 0.006 && Math.abs(now.z - s.z) < 0.006, "as outras ficam");
  }
  assert.ok(area.tools.every((t) => t.at)); // todas guardaram o lugar
  assert.deepEqual(normalizeCabinet(layout.cabinets[0]).drawers[0].tools[0].at, { x: 0.2, z: 0.5 }); // e sobrevivem ao salvar
  // nova ferramenta: primeiro lugar livre, sem encostar
  layout = addTool(layout, "Q-01", "quadro", { type: "alicate-hilok", code: "D" }).layout;
  const spots = boardSpots(layout.cabinets[0].drawers[0]).spots;
  assert.equal(spots.length, 4);
  for (const s of spots) assert.ok(fitsAt(layout.cabinets[0].drawers[0], s.toolId, s));
});

test("quadro: 'Ir até' mira no meio do painel (não no chão) e a folha do celular fala em quadro", async () => {
  const { focusView } = await import("../mobile/focus.js");
  const { peekFor } = await import("../mobile/peek.js");
  const { BOARD_VIEW } = await import("./cabinet.js");
  let { layout } = addCabinet({ ...empty, kanbans: [], areas: [] }, "", 4, 2, "quadro");
  layout = { ...layout, cabinets: layout.cabinets.map((c) => ({ ...c, rotation: 90 })) };
  const v = focusView(layout, "Q-01");
  assert.equal(v.y, BOARD_VIEW.y);
  assert.equal(v.radius, BOARD_VIEW.radius);
  assert.ok(Math.abs(v.x - (4 + BOARD_VIEW.z)) < 1e-9 && Math.abs(v.z - 2) < 1e-9); // girado 90°: o meio do painel fica para -x
  layout = addTool(layout, "Q-01", "quadro", { type: "torquimetro" }).layout;
  assert.equal(peekFor({ layout, selected: "Q-01" }).subtitle, "Quadro · 1 ferramenta");
});
