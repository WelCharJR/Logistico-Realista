import test from "node:test";
import assert from "node:assert/strict";
import { peekFor } from "./peek.js";

const box = (code) => ({ id: "A-1", code, name: code ? "Rebite" : "", qty: code ? 4 : 0 });
const layout = {
  kanbans: [
    { id: "K-1", name: "Rebites", slots: [box("R1"), box("R2"), box("R3"), box(""), box("")] },
    { id: "K-2", name: "", slots: [box("")] },
  ],
  cabinets: [{ id: "G-1", name: "Gaveteiro A", drawers: Array.from({ length: 7 }, (_, i) => ({ id: String(i + 1) })) }],
  areas: [{ id: "E-1", name: "Montagem asa" }],
  paths: [],
};

test("kanban selecionado: nome e caixas com material", () => {
  assert.deepEqual(peekFor({ layout, selected: "K-1" }), { title: "Rebites", subtitle: "3 caixas" });
  assert.deepEqual(peekFor({ layout, selected: "K-2" }), { title: "K-2", subtitle: "0 caixas" });
});

test("gaveteiro selecionado: nome e gavetas", () => {
  assert.deepEqual(peekFor({ layout, selected: "G-1" }), { title: "Gaveteiro A", subtitle: "7 gavetas" });
});

test("área selecionada", () => {
  assert.deepEqual(peekFor({ layout, selected: "E-1" }), { title: "Montagem asa", subtitle: "Estação" });
});

test("nada selecionado: a lista, com singular e plural", () => {
  assert.deepEqual(peekFor({ layout, selected: null }), { title: "Lista", subtitle: "2 kanbans · 1 área" });
  assert.deepEqual(peekFor({ layout: { ...layout, kanbans: [layout.kanbans[0]], areas: [] }, selected: null }), { title: "Lista", subtitle: "1 kanban · 0 áreas" });
});

test("pescador selecionado: nome e número de caixas", () => {
  const layout = { kanbans: [], cabinets: [], pescadores: [{ id: "PE-01", name: "Pescador A", x: 10, z: 10, rotation: 0, boxes: Array.from({ length: 10 }, (_, i) => ({ id: String(i + 1), perSide: 5, cells: [] })) }], areas: [], paths: [] };
  assert.deepEqual(peekFor({ layout, selected: "PE-01" }), { title: "Pescador A", subtitle: "10 caixas" });
});

test("sala: nome e tipo/andar", () => {
  const layout = { kanbans: [], areas: [], rooms: [{ id: "SL-01", type: "auditorio", name: "Auditório", wall: "back", x: 0, length: 14, depth: 6, floor: 1 }] };
  assert.deepEqual(peekFor({ layout, selected: "SL-01" }), { title: "Auditório", subtitle: "Auditório · andar de cima" });
});
