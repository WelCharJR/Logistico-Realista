import test from "node:test";
import assert from "node:assert/strict";
import { findRoomSpot, pickWall, roomProblem, roomRect, roomWarnings, slideRoom, stairRect, upperRoomsNeedHeight } from "./roomPlacement.js";
import { collisionAt } from "../hangar/placement.js";
import { hallBounds, minHallFor } from "../hangar/hallSize.js";
import { ROOM } from "./room.js";

const room = (o) => ({ id: "SL-01", type: "copa", name: "Copa", wall: "back", x: 0, length: 6, depth: 4, floor: 0, ...o });
const lay = (o = {}) => ({ hall: { width: 60, depth: 44, height: 8.5 }, gates: { start: true, end: true }, docks: 2, kanbans: [], cabinets: [], pescadores: [], areas: [], paths: [], rooms: [], ...o });
const B = hallBounds({ width: 60, depth: 44, height: 8.5 });

test("retângulo da sala encostado na parede", () => {
  assert.deepEqual(roomRect(room({ x: 5 }), B), { minX: 2, maxX: 8, minZ: -22, maxZ: -18 });
  assert.deepEqual(roomRect(room({ wall: "front", depth: 5 }), B), { minX: -3, maxX: 3, minZ: 17, maxZ: 22 });
});

test("sala livre no fundo: sem problema", () => assert.equal(roomProblem(room({ x: 5 }), lay()), null));

test("porta de pessoas da frente", () => assert.deepEqual(roomProblem(room({ wall: "front", x: 0 }), lay()), { kind: "door" }));

test("faixa livre do portão/entrada no canto", () => {
  assert.equal(roomProblem(room({ wall: "front", x: -26, depth: 8 }), lay()).kind, "entrance");
});

test("salas do mesmo andar não se sobrepõem; térreo + andar de cima pode", () => {
  const a = room({ id: "SL-01", x: 5, length: 6 });
  assert.deepEqual(roomProblem(room({ id: "SL-02", x: 8 }), lay({ rooms: [a] })), { kind: "room", id: "SL-01" });
  assert.equal(roomProblem(room({ id: "SL-02", x: 5, floor: 1, length: 6 }), lay({ rooms: [a] })), null);
});

test("andar de cima precisa de 8 m de altura", () => {
  assert.deepEqual(roomProblem(room({ floor: 1, x: 5 }), lay({ hall: { width: 60, depth: 44, height: 7.5 } })), { kind: "height" });
});

test("sala do térreo sobre kanban; sobre área comum e rota pode", () => {
  const k = { id: "K-01", x: 5, z: -20, rotation: 0 };
  assert.deepEqual(roomProblem(room({ x: 5 }), lay({ kanbans: [k] })), { kind: "kanban", id: "K-01" });
  const area = { id: "A-1", type: "generic", points: [{ x: 0, z: -22 }, { x: 10, z: -22 }, { x: 10, z: -15 }, { x: 0, z: -15 }] };
  const path = { id: "P-1", width: 2.4, points: [{ x: -20, z: -20 }, { x: 20, z: -20 }] };
  assert.equal(roomProblem(room({ x: 5 }), lay({ areas: [area], paths: [path] })), null);
});

test("kanban não entra na sala do térreo nem na escada", () => {
  const r = room({ x: 5 });
  assert.deepEqual(collisionAt({ id: "K-9", x: 5, z: -20, rotation: 0 }, lay({ rooms: [r] }), "kanban"), { kind: "room", id: "SL-01" });
  const up = room({ x: 5, floor: 1 });
  const s = stairRect(up, B, [up]);
  assert.ok(s);
  const cx = (s.minX + s.maxX) / 2, cz = (s.minZ + s.maxZ) / 2;
  assert.deepEqual(collisionAt({ id: "P-9", x: cx, z: cz, rotation: 0 }, lay({ rooms: [up] }), "pescador"), { kind: "room", id: "SL-01" });
  assert.equal(collisionAt({ id: "K-9", x: 5, z: -20, rotation: 0 }, lay({ rooms: [up] }), "kanban"), null); // embaixo da sala de cima (sem escada) pode
});

test("escada: lado de menor x se couber; senão o outro; ocupa 1,2 m", () => {
  const up = room({ x: 5, floor: 1 });
  const s = stairRect(up, B, [up]);
  assert.equal(s.maxX, 2);
  assert.ok(Math.abs(s.maxX - s.minX - ROOM.stairWidth) < 1e-9);
  assert.equal(s.minZ, -22);
  const blockLeft = room({ id: "SL-02", x: -1, length: 6 });
  assert.equal(stairRect(up, B, [up, blockLeft]).minX, 8);
  const pesc = { id: "PE-01", x: 1.4, z: -20, rotation: 0 };
  assert.equal(roomProblem(up, lay({ pescadores: [pesc], rooms: [] })).kind, "pescador");
});

test("deslizar e escolher a parede", () => {
  assert.equal(slideRoom(room({ length: 6 }), 999, B).x, 30 - 3 - 0.5);
  assert.equal(slideRoom(room({ length: 6 }), -999, B).x, -30 + 3 + 0.5);
  assert.equal(slideRoom(room({}), 3.26, B).x, 3.5);
  assert.equal(pickWall(5), "front");
  assert.equal(pickWall(-5), "back");
});

test("lugar livre mais perto do pedido; sem lugar → null", () => {
  const a = room({ id: "SL-01", x: 0, length: 6 });
  assert.equal(findRoomSpot(lay({ rooms: [a] }), room({ id: "SL-02", x: 1 })), 6);
  const small = { hall: { width: 40, depth: 30, height: 8.5 } };
  const big = room({ id: "SL-01", x: 0, length: 20 });
  assert.equal(findRoomSpot(lay({ ...small, rooms: [big] }), room({ id: "SL-02", length: 20 })), null);
});

test("hangar mínimo considera as salas", () => {
  const rooms = [-20, 0, 20].map((x, i) => room({ id: "SL-0" + i, x, length: 20 }));
  assert.ok(minHallFor(lay({ rooms })).width >= 61);
  assert.ok(minHallFor(lay({ rooms: [room({ depth: 8 })] })).depth >= 20);
});

test("altura: sala de cima exige 8 m", () => {
  assert.equal(upperRoomsNeedHeight(lay({ rooms: [room({ floor: 1 })] })), 8);
  assert.equal(upperRoomsNeedHeight(lay({ rooms: [room()] })), 0);
});

test("avisos de sala já salva", () => {
  const r = room({ wall: "front", x: -26, depth: 8 });
  assert.deepEqual(roomWarnings(r, lay({ rooms: [r] })), ["Esta sala bloqueia uma entrada"]);
  const k = { id: "K-01", x: 5, z: -20, rotation: 0 };
  assert.deepEqual(roomWarnings(room({ x: 5 }), lay({ kanbans: [k] })), ["Sala em cima de outro item"]);
});

test("enfeites desviam das salas, escadas e faixas livres", async () => {
  const { propsKeepOut } = await import("./roomPlacement.js");
  const r = room({ x: 5 });
  const out = propsKeepOut(lay({ rooms: [r] }), B);
  assert.ok(out.some((z) => z.minX === -30 && z.maxX === -25 && z.minZ === -16)); // portão esquerdo
  assert.ok(out.some((z) => z.minX === 2 && z.maxX === 8 && z.minZ === -22)); // a sala
});

test("letreiro: 5,4 m; sobe para 7,6 com sala de cima no centro do fundo; sem lugar → null", async () => {
  const { signHeight } = await import("./roomPlacement.js");
  assert.equal(signHeight([], B), 5.4);
  const audit = room({ type: "auditorio", floor: 1, x: 0, length: 14 });
  assert.equal(signHeight([audit], B), 7.6);
  assert.equal(signHeight([audit], hallBounds({ width: 60, depth: 44, height: 8 })), null);
  assert.equal(signHeight([room({ x: 0, floor: 0 })], B), 5.4); // sala do térreo (3,5 m) não cobre o letreiro
  assert.equal(signHeight([{ ...audit, wall: "front" }], B), 5.4);
});

test("sala de cima sem lugar para a escada: aviso no cartão", async () => {
  const { roomWarnings } = await import("./roomPlacement.js");
  const r = (o) => ({ id: "SL-01", type: "auditorio", name: "A", wall: "back", x: 0, length: 6, depth: 4, floor: 0, ...o });
  const L = { hall: { width: 58, depth: 44, height: 8.5 }, gates: { start: true, end: true }, docks: 0, kanbans: [], cabinets: [], pescadores: [], areas: [], paths: [] };
  // escada não cabe à esquerda (sala do térreo) nem à direita (ponta da parede)
  const rooms = [r({ id: "SL-01", x: 15, length: 6 }), r({ id: "SL-02", x: 23, length: 10, floor: 1 })];
  assert.deepEqual(roomWarnings(rooms[1], { ...L, rooms }), ["Sala sem lugar para a escada"]);
});

test("layoutFitsHall: tamanho mínimo e 8 m para o andar de cima", async () => {
  const { layoutFitsHall } = await import("./roomPlacement.js");
  const L = { kanbans: [], areas: [], paths: [], rooms: [{ id: "SL-01", type: "auditorio", name: "A", wall: "back", x: 0, length: 6, depth: 4, floor: 1 }] };
  assert.equal(layoutFitsHall(L, { width: 60, depth: 44, height: 8.5 }), true);
  assert.equal(layoutFitsHall(L, { width: 60, depth: 44, height: 7 }), false);
  assert.equal(layoutFitsHall(L, { width: 4, depth: 44, height: 8.5 }), false);
});

const ent = (o) => ({ id: "SL-05", type: "entrada", name: "Entrada", wall: "back", x: -20, length: 3, depth: 5, floor: 0, ...o });

test("porta antiga só sem entradas", () => {
  const copaFrente = room({ wall: "front", x: 0 });
  assert.deepEqual(roomProblem(copaFrente, lay()), { kind: "door" });
  assert.equal(roomProblem(copaFrente, lay({ rooms: [ent({ wall: "front", x: 20 })] })), null);
});

test("sala de cima em cima de entrada (e o contrário)", () => {
  const aud = room({ id: "SL-02", type: "auditorio", x: -15, length: 14, depth: 6, floor: 1, ownStair: false });
  assert.deepEqual(roomProblem(aud, lay({ rooms: [ent()] })), { kind: "entrance-below" });
  assert.deepEqual(roomProblem(ent(), lay({ rooms: [aud] })), { kind: "entrance-below" });
  assert.equal(roomProblem(aud, lay({ rooms: [ent({ wall: "front" })] })), null);
});

test("sala de cima sem escada própria não pede lugar de escada", () => {
  // encostada na ponta e com sala do térreo do outro lado: sem lugar para escada
  const ground = room({ id: "SL-03", x: -24, length: 4 });
  const up = room({ id: "SL-02", type: "auditorio", x: -15, length: 14, depth: 6, floor: 1 });
  const L = lay({ rooms: [ground, room({ id: "SL-04", x: -6.5, length: 3 })] });
  assert.deepEqual(roomProblem({ ...up, ownStair: true }, L), { kind: "stair" });
  assert.equal(roomProblem({ ...up, ownStair: false }, L), null);
  assert.equal(stairRect({ ...up, ownStair: false }, B, []), null);
});

test("aviso de acesso", () => {
  const up = room({ id: "SL-02", type: "auditorio", x: 10, length: 10, depth: 6, floor: 1, ownStair: false });
  const msg = "Sem acesso: adicione uma entrada nesta parede ou ligue a escada própria";
  assert.ok(roomWarnings(up, lay({ rooms: [up] })).includes(msg));
  assert.ok(!roomWarnings(up, lay({ rooms: [up, ent()] })).includes(msg));
  const own = { ...up, ownStair: true };
  assert.ok(!roomWarnings(own, lay({ rooms: [own] })).includes(msg));
  assert.ok(!roomWarnings(up, lay({ rooms: [up] })).includes("Sala sem lugar para a escada"));
});

test("coluna da passarela bloqueia móvel novo e avisa quem já está embaixo", () => {
  const up = room({ id: "SL-02", type: "auditorio", x: 5, length: 14, depth: 6, floor: 1, ownStair: false });
  const L = lay({ rooms: [ent(), up] });
  // coluna na ponta de cima da passarela: x ≈ 12, z ≈ −22 + 7,2 − 0,15
  const hit = collisionAt({ id: "K-NEW", x: 11.8, z: -15, rotation: 0 }, L, "kanban");
  assert.equal(hit?.kind, "room");
  const withKanban = { ...L, kanbans: [{ id: "K-1", x: 11.8, z: -15, rotation: 0, slots: [] }] };
  const owners = ["SL-05", "SL-02"].filter((id) => roomWarnings(withKanban.rooms.find((r) => r.id === id), withKanban).includes("Sala em cima de outro item"));
  assert.equal(owners.length, 1);
});

test("a primeira entrada pode ficar no lugar da porta antiga", () => {
  assert.equal(roomProblem(ent({ wall: "front", x: 0 }), lay()), null);
  assert.equal(findRoomSpot(lay(), ent({ wall: "front", x: 0 })), 0);
});
