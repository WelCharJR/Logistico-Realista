import test from "node:test";
import assert from "node:assert/strict";
import { upperAccess, upperCorridors } from "./corridor.js";
import { hallBounds } from "../hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 }, { gates: { start: true, end: true }, docks: 2 });
const R = (o) => ({ id: "X", type: "auditorio", name: "S", wall: "back", x: 0, length: 6, depth: 6, floor: 1, ownStair: false, separate: false, ...o });
const ent = (o) => ({ id: "EA", type: "entrada", name: "Entrada", wall: "back", x: -25, length: 3, depth: 6, floor: 0, ...o });
const aud = R({ id: "AUD", x: -16, length: 14 });
const arq = R({ id: "ARQ", x: 13.75, length: 11.5, separate: true }); // 8 … 19,5
const sup = R({ id: "SUP", x: 24, length: 6 }); // 21 … 27

test("corredor partido pela sala separada; acesso pelo trecho", () => {
  const rooms = [ent(), aud, arq, sup];
  const c = upperCorridors(rooms, B);
  assert.equal(c.length, 2);
  assert.deepEqual(c[0], { wall: "back", minX: -26.5, maxX: -9, entrances: ["EA"], rooms: ["AUD"] });
  assert.deepEqual([c[1].minX, c[1].maxX, c[1].entrances, c[1].rooms], [21, 27, [], ["SUP"]]);
  assert.equal(upperAccess(aud, rooms), true);
  assert.equal(upperAccess(sup, rooms), false);
  assert.equal(upperAccess(arq, rooms), false);
});

test("entrada encostada na sala separada serve a ela, não ao corredor", () => {
  const eb = ent({ id: "EB", x: 21, length: 3 }); // 19,5 … 22,5: encosta no arquivo
  const sup2 = R({ id: "SUP", x: 25.5, length: 5 }); // 23 … 28
  const rooms = [ent(), aud, arq, eb, sup2];
  assert.equal(upperAccess(arq, rooms), true);
  assert.equal(upperAccess(sup2, rooms), false);
  assert.ok(upperCorridors(rooms, B).every((c) => !c.entrances.includes("EB")));
});

test("escada própria sempre dá acesso; outra parede não conta", () => {
  assert.equal(upperAccess(R({ id: "S", ownStair: true }), [R({ id: "S", ownStair: true })]), true);
  assert.equal(upperAccess(aud, [aud, ent({ wall: "front" })]), false);
  assert.deepEqual(upperCorridors([ent()], B), []);
});
