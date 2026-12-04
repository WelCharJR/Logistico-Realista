import test from "node:test";
import assert from "node:assert/strict";
import { CABINET, emptyCabinet, nextCabinetId, nextToolId, normalizeCabinet, validCabinet } from "./cabinet.js";
import { normalizeLayout } from "../hangar/layout.js";

const tool = (id, extra = {}) => ({ id, type: "furadeira", code: "FER-" + id, name: "Furadeira", out: null, calibratedAt: null, calibrationDays: null, ...extra });

test("gaveteiro vazio: 7 gavetas, 5 rasas e 2 fundas", () => {
  const c = emptyCabinet("G-01", "Linha 3", 2, 3);
  assert.deepEqual([c.id, c.name, c.x, c.z, c.rotation], ["G-01", "Linha 3", 2, 3, 0]);
  assert.deepEqual(c.drawers.map((d) => d.id), ["1", "2", "3", "4", "5", "6", "7"]);
  assert.deepEqual(c.drawers.map((d) => d.depth), CABINET.drawers);
  assert.equal(CABINET.drawers.filter((d) => d === "rasa").length, 5);
  assert.deepEqual([CABINET.w, CABINET.d, CABINET.h], [1.1, 0.6, 1.0]);
});

test("próximos ids", () => {
  assert.equal(nextCabinetId([]), "G-01");
  assert.equal(nextCabinetId([{ id: "G-01" }, { id: "G-03" }]), "G-02");
  const d = { id: "3", tools: [tool("3-01"), tool("3-02")] };
  assert.equal(nextToolId(d), "3-03");
  assert.equal(nextToolId({ id: "6", tools: [] }), "6-01");
});

test("layout sem gaveteiros ganha lista vazia; gaveteiro salvo volta igual", () => {
  assert.deepEqual(normalizeLayout({ kanbans: [] }).cabinets, []);
  const c = emptyCabinet("G-01", "Linha 3");
  c.drawers[5].tools.push(tool("6-01", { out: { who: "J. Silva", since: "2026-12-01T00:00:00.000Z" } }));
  assert.deepEqual(normalizeLayout({ kanbans: [], cabinets: [c] }).cabinets, [c]);
});

test("normalizeCabinet completa gavetas e descarta ferramenta sem id", () => {
  const c = normalizeCabinet({ id: "G-02", name: "X", x: 1, z: 1, drawers: [{ id: "1", tools: [{ type: "furadeira" }, tool("1-01")] }] });
  assert.equal(c.drawers.length, 7);
  assert.deepEqual(c.drawers[0].tools.map((t) => t.id), ["1-01"]);
  assert.equal(c.rotation, 0);
});

test("validCabinet: estrutura sim, tipo não", () => {
  const ok = emptyCabinet("G-01", "A");
  assert.equal(validCabinet(ok), true);
  assert.equal(validCabinet({ ...ok, drawers: ok.drawers.slice(0, 6) }), false);
  const dup = emptyCabinet("G-01", "A");
  dup.drawers[0].tools.push(tool("1-01"));
  dup.drawers[1].tools.push(tool("1-01"));
  assert.equal(validCabinet(dup), false);
  const noWho = emptyCabinet("G-01", "A");
  noWho.drawers[0].tools.push(tool("1-01", { out: {} }));
  assert.equal(validCabinet(noWho), false);
  const future = emptyCabinet("G-01", "A");
  future.drawers[0].tools.push(tool("1-01", { type: "lixadeira" }));
  assert.equal(validCabinet(future), true);
  assert.equal(validCabinet({ ...ok, x: "a" }), false);
});
