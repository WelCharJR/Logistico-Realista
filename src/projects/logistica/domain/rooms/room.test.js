import test from "node:test";
import assert from "node:assert/strict";
import { ROOM, ROOM_TYPES, newRoom, nextRoomId, normalizeRoom, validRoom } from "./room.js";
import { normalizeLayout } from "../hangar/layout.js";

test("tipos e padrões da spec", () => {
  assert.deepEqual(Object.keys(ROOM_TYPES), ["copa", "supervisores", "maquinas", "ferramentaria", "vestiario", "auditorio", "generica", "entrada"]);
  assert.deepEqual([ROOM_TYPES.auditorio.length, ROOM_TYPES.auditorio.depth, ROOM_TYPES.auditorio.floor], [14, 6, 1]);
  assert.deepEqual([ROOM_TYPES.ferramentaria.length, ROOM_TYPES.ferramentaria.depth], [10, 5]);
  assert.equal(ROOM.storey, 3.5);
  assert.equal(ROOM.upperMinHeight, 8);
});

test("normalizeRoom: padrões, limites, passo de 0,5 e nome cortado em 40", () => {
  const r = normalizeRoom({});
  assert.deepEqual({ type: r.type, wall: r.wall, length: r.length, depth: r.depth, floor: r.floor, name: r.name }, { type: "generica", wall: "front", length: 6, depth: 4, floor: 0, name: "Sala" });
  assert.equal(normalizeRoom({ length: 25 }).length, 20);
  assert.equal(normalizeRoom({ depth: 1 }).depth, 2);
  assert.equal(normalizeRoom({ depth: 3.3 }).depth, 3.5);
  assert.equal(normalizeRoom({ name: "x".repeat(60) }).name.length, 40);
  assert.equal(normalizeRoom({ type: "xpto" }).type, "generica");
  assert.equal(normalizeRoom({ floor: 7 }).floor, 0);
  assert.equal(normalizeRoom({ wall: "back", x: "3" }).x, 3);
});

test("id: o primeiro SL-NN livre (como PE-NN do pescador)", () => {
  assert.equal(nextRoomId([]), "SL-01");
  assert.equal(nextRoomId([{ id: "SL-01" }, { id: "SL-07" }]), "SL-02");
});

test("newRoom usa os padrões do tipo", () => {
  const r = newRoom("auditorio", "back", 4, "SL-03");
  assert.deepEqual(r, { id: "SL-03", type: "auditorio", name: "Auditório", wall: "back", x: 4, length: 14, depth: 6, floor: 1, ownStair: false, separate: false });
});

test("layout sem salas abre com rooms vazio; backup valida salas", () => {
  assert.deepEqual(normalizeLayout({ kanbans: [] }).rooms, []);
  assert.equal(normalizeLayout({ kanbans: [], rooms: [{ id: "SL-01", length: 99 }] }).rooms[0].length, 20);
  assert.equal(validRoom({ id: "SL-01", type: "copa", wall: "front", x: 0, length: 6, depth: 4, floor: 0, name: "Copa" }), true);
  assert.equal(validRoom({ id: 3 }), false);
});

test("entrada: térreo e limites", () => {
  const r = normalizeRoom({ type: "entrada", floor: 1, length: 1, depth: 20 });
  assert.deepEqual([r.floor, r.length, r.depth], [0, 3, 8]);
  assert.equal(newRoom("entrada", "front", 0, "SL-01").name, "Entrada");
  assert.equal(normalizeRoom({ type: "entrada" }).name, "Entrada");
});

test("ownStair: antiga sem o campo mantém a escada; nova não tem", () => {
  assert.equal(normalizeRoom({ type: "auditorio", floor: 1 }).ownStair, true);
  assert.equal(normalizeRoom({ type: "auditorio", floor: 1, ownStair: false }).ownStair, false);
  assert.equal(newRoom("auditorio", "back", 0, "SL-02").ownStair, false);
  assert.equal("ownStair" in normalizeRoom({ type: "copa", floor: 0 }), false);
  assert.equal(validRoom({ id: "SL-01", type: "auditorio", name: "A", wall: "back", x: 0, length: 6, depth: 4, floor: 1, ownStair: "x" }), false);
});
