import test from "node:test";
import assert from "node:assert/strict";
import { BLOCK, placeOnWall, unifyDepths, wallBlocks, wallDepth } from "./block.js";
import { setWallDepth } from "./roomPlacement.js";
import { normalizeLayout } from "../hangar/layout.js";
import { collisionAt } from "../hangar/placement.js";
import { updateRoom } from "./roomEdits.js";
import { commitMove, placeAt, startMove } from "../hangar/tapMove.js";
import { hallBounds } from "../hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 }, { gates: { start: true, end: true }, docks: 2 });
const R = (o) => ({ id: "SL-01", type: "copa", name: "Copa", wall: "back", x: 0, length: 6, depth: 6, floor: 0, ...o });
const lay = (rooms, o = {}) => ({ hall: { width: 60, depth: 44, height: 8.5 }, gates: { start: true, end: true }, docks: 2, kanbans: [], cabinets: [], pescadores: [], areas: [], paths: [], rooms, ...o });

test("constantes do bloco", () => {
  assert.deepEqual(BLOCK, { minDepth: 4, entranceMinDepth: 5, maxDepth: 8, corridor: 1.5, defaultDepth: 6 });
});

test("layout antigo unifica a profundidade na maior", () => {
  const l = normalizeLayout(lay([R({ depth: 4 }), R({ id: "SL-02", type: "auditorio", x: 15, depth: 6, floor: 1 }), R({ id: "SL-03", wall: "front", depth: 3 })]));
  assert.deepEqual(l.rooms.map((r) => r.depth), [6, 6, 3]);
  assert.deepEqual(unifyDepths([R({ depth: 5 }), R({ id: "B", depth: 7 })]).map((r) => r.depth), [7, 7]);
  assert.equal(wallDepth([R({ depth: 5 })], "front"), null);
  assert.equal(wallDepth([R({ depth: 5 }), R({ id: "B", depth: 7 })], "back", "B"), 5);
});

test("bloco vai da primeira à última peça; 2 andares só com sala de cima", () => {
  const e = R({ id: "SL-05", type: "entrada", x: -25, length: 3 });
  const [blk] = wallBlocks([e, R({ x: 10 })], B);
  assert.deepEqual([blk.wall, blk.minX, blk.maxX, blk.depth, blk.storeys], ["back", -26.5, 13, 6, 1]);
  assert.deepEqual(blk.rect, { minX: -26.5, maxX: 13, minZ: -22, maxZ: -16 });
  assert.equal(wallBlocks([e, R({ x: 10, floor: 1, type: "auditorio" })], B)[0].storeys, 2);
});

test("profundidade do bloco: todas as peças, mínimo com entrada, recusa sem mudar nada", () => {
  const l = lay([R(), R({ id: "SL-02", x: 15 }), R({ id: "SL-03", wall: "front", depth: 5 })]);
  const r = setWallDepth(l, "back", 7);
  assert.deepEqual(r.layout.rooms.map((o) => o.depth), [7, 7, 5]);
  const withEnt = lay([R({ depth: 6 }), R({ id: "SL-05", type: "entrada", x: 15, length: 3 })]);
  assert.deepEqual(setWallDepth(withEnt, "back", 4).layout.rooms.map((o) => o.depth), [5, 5]);
  assert.deepEqual(setWallDepth(l, "back", 3).layout.rooms.map((o) => o.depth).slice(0, 2), [4, 4]);
  const blocked = lay([R()], { kanbans: [{ id: "K-1", x: 0, z: -22 + 6.6, rotation: 0, slots: [] }] });
  const no = setWallDepth(blocked, "back", 7);
  assert.equal(no.error, "Não cabe aqui");
  assert.equal(no.layout, undefined);
  // pelo cartão: updateRoom com depth vai para o bloco
  assert.deepEqual(updateRoom(l, "SL-01", { depth: 7.5 }).layout.rooms.map((o) => o.depth), [7.5, 7.5, 5]);
});

test("kanban novo no vão fechado do bloco é recusado", () => {
  const l = lay([R({ x: -20 }), R({ id: "SL-02", x: 10 })]);
  assert.equal(collisionAt({ id: "K-NEW", x: 0, z: -22 + 2, rotation: 0 }, l, "kanban")?.kind, "room");
  assert.equal(collisionAt({ id: "K-NEW", x: 0, z: -22 + 9, rotation: 0 }, l, "kanban"), null);
});

test("mudar de parede assume a profundidade do bloco de lá", () => {
  const l = lay([R({ depth: 6 }), R({ id: "SL-02", wall: "front", x: 15, depth: 7 })]);
  assert.equal(placeOnWall({ ...l.rooms[0], wall: "front" }, l.rooms).depth, 7);
  assert.equal(updateRoom(l, "SL-01", { wall: "front", x: -10 }).layout.rooms[0].depth, 7);
  let s = startMove(l, "SL-01");
  s = placeAt(s, { x: -10, z: 20 }, l); // fora da porta antiga do meio da frente
  assert.equal(commitMove(l, s).rooms.find((o) => o.id === "SL-01").depth, 7);
});
