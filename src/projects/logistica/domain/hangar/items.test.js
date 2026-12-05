import test from "node:test";
import assert from "node:assert/strict";
import { addCabinetAt, addKanbanAt, removeItem, removeWithUndo, restoreItem } from "./items.js";

const layout = {
  kanbans: [{ id: "K-1", x: 0, z: 0 }],
  cabinets: [{ id: "G-01", x: 2, z: 2, drawers: [] }],
  areas: [{ id: "A-1", points: [] }],
  paths: [{ id: "P-1", points: [] }],
};

test("apagar tira o objeto da lista certa; id desconhecido devolve o mesmo layout", () => {
  assert.equal(removeItem(layout, "K-1").kanbans.length, 0);
  assert.equal(removeItem(layout, "G-01").cabinets.length, 0);
  assert.equal(removeItem(layout, "A-1").areas.length, 0);
  assert.equal(removeItem(layout, "P-1").paths.length, 0);
  assert.equal(removeItem(layout, "X"), layout);
});

test("kanban novo no ponto pedido, com nome genérico e todas as caixas", () => {
  const { layout: next, id } = addKanbanAt(layout, { x: 3, z: 4 });
  const k = next.kanbans.find((o) => o.id === id);
  assert.match(id, /^K-\d{4}$/);
  assert.equal(k.name, "Novo kanban");
  assert.deepEqual([k.x, k.z, k.rotation], [3, 4, 0]);
  assert.ok(k.slots.length > 10);
});

test("gaveteiro novo no ponto pedido", () => {
  const { layout: next, id } = addCabinetAt(layout, { x: -1, z: 5 });
  const c = next.cabinets.find((o) => o.id === id);
  assert.deepEqual([c.x, c.z], [-1, 5]);
});

test("apagar guarda o que saiu; Desfazer põe de volta no mesmo lugar da lista", () => {
  const { layout: next, removed } = removeWithUndo(layout, "A-1");
  assert.equal(next.areas.length, 0);
  const back = restoreItem({ ...next, kanbans: [...next.kanbans, { id: "K-9" }] }, removed);
  assert.deepEqual(back.areas, layout.areas);
  assert.equal(back.kanbans.length, 2); // o que mudou depois fica
  assert.equal(restoreItem(layout, removed), layout); // já existe: nada muda
  assert.deepEqual(removeWithUndo(layout, "X"), { layout, removed: null });
});
