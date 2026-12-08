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
  const l = lay([R({ depth: 6 }), R({ id: "SL-02", wall: "front", x: -18, depth: 7 })]); // longe da porta antiga do meio
  assert.equal(placeOnWall({ ...l.rooms[0], wall: "front" }, l.rooms).depth, 7);
  assert.equal(updateRoom(l, "SL-01", { wall: "front", x: -10 }).layout.rooms[0].depth, 7);
  let s = startMove(l, "SL-01");
  s = placeAt(s, { x: -10, z: 20 }, l); // fora da porta antiga do meio da frente
  assert.equal(commitMove(l, s).rooms.find((o) => o.id === "SL-01").depth, 7);
});

// ---- revisão final ----
test("entrada numa parede rasa aprofunda o bloco inteiro para 5 m (adicionar, mover, cartão)", async () => {
  const { addRoomAt } = await import("../hangar/items.js");
  const l = lay([R({ depth: 4 }), R({ id: "SL-02", x: 15, depth: 4 })]);
  const a = addRoomAt(l, { type: "entrada", wall: "back", x: -20 }).layout;
  assert.deepEqual(a.rooms.map((r) => r.depth), [5, 5, 5]);
  const withFront = lay([R({ depth: 4 }), R({ id: "SL-05", type: "entrada", wall: "front", x: -20, length: 3, depth: 6 })]);
  assert.deepEqual(updateRoom(withFront, "SL-05", { wall: "back", x: -20 }).layout.rooms.map((r) => r.depth), [5, 5]);
  let s = startMove(withFront, "SL-05");
  s = placeAt(s, { x: -20, z: -20 }, withFront);
  assert.deepEqual(commitMove(withFront, s).rooms.map((r) => r.depth), [5, 5]);
  assert.deepEqual(updateRoom(l, "SL-02", { type: "entrada" }).layout.rooms.map((r) => r.depth), [5, 5]);
});

test("mover a peça da ponta não reconfere o vão que já existia", () => {
  const k = { id: "K1", x: -5, z: -22 + 2, rotation: 0, slots: [] }; // preso num vão (layout antigo)
  const l = lay([R({ x: -15 }), R({ id: "SL-02", x: 10 })], { kanbans: [k] });
  assert.equal(updateRoom(l, "SL-01", { x: -14 }).error, undefined);
});

test("item preso dentro do bloco ganha aviso", async () => {
  const { roomWarnings } = await import("./roomPlacement.js");
  const k = { id: "K1", x: -5, z: -22 + 2, rotation: 0, slots: [] };
  const l = lay([R({ x: -15 }), R({ id: "SL-02", x: 10 })], { kanbans: [k] });
  assert.ok(roomWarnings(l.rooms[0], l).includes("Item preso dentro do bloco"));
});

test("escada própria prefere o lado de fora do bloco e o bloco não a engole", async () => {
  const { stairRect, roomProblem } = await import("./roomPlacement.js");
  const e = R({ id: "E", type: "entrada", x: -20, length: 3 });
  const up = R({ id: "U", type: "auditorio", x: 5, length: 6, floor: 1, ownStair: true });
  const s = stairRect(up, B, [e]);
  assert.ok(s.minX >= 8 - 1e-9, `escada dentro do bloco: ${s.minX}`);
  const beyond = R({ id: "C", x: 14, length: 6 }); // 11 … 17: o bloco passaria por cima da escada (8 … 9,2)
  assert.equal(roomProblem(beyond, lay([e, up])).kind, "room");
});

test("bloco não cresce por cima da porta antiga (sem entradas)", async () => {
  const { roomProblem } = await import("./roomPlacement.js");
  const l = lay([R({ wall: "front", x: -10 })]);
  assert.equal(roomProblem(R({ id: "SL-02", wall: "front", x: 10 }), l)?.kind, "door");
});
