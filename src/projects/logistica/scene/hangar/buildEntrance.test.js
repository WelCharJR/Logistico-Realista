import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildEntrance } from "./buildEntrance.js";
import { buildRoom } from "./buildRoom.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 });
const ent = (o) => ({ id: "SL-01", type: "entrada", name: "Entrada", wall: "back", x: -20, length: 3, depth: 5, floor: 0, ...o });
const aud = { id: "SL-02", type: "auditorio", name: "Auditório", wall: "back", x: 5, length: 14, depth: 6, floor: 1, ownStair: false };
const named = (g, name) => {
  const out = [];
  g.traverse((o) => o.name === name && out.push(o));
  return out;
};

test("escada só com andar de cima na mesma parede", () => {
  const plain = buildEntrance(ent(), B, { rooms: [ent()] });
  assert.equal(plain.userData.stair, false);
  assert.equal(named(plain, "stair").length, 0);
  const up = buildEntrance(ent(), B, { rooms: [ent(), aud] });
  assert.equal(up.userData.stair, true);
  assert.equal(named(up, "stair").length, 1);
  assert.equal(buildEntrance(ent(), B, { rooms: [ent(), { ...aud, wall: "front" }] }).userData.stair, false);
});

test("catracas pelo comprimento", () => {
  assert.equal(named(buildEntrance(ent(), B, { rooms: [] }), "turnstile").length, 2);
  assert.equal(named(buildEntrance(ent({ length: 8 }), B, { rooms: [] }), "turnstile").length, 4);
});

test("buildRoom delega a entrada e mantém o userData das salas", () => {
  const g = buildRoom(ent(), B, { rooms: [] });
  assert.deepEqual([g.userData.id, g.userData.kind, g.userData.wall, g.userData.halfX, g.userData.halfZ], ["SL-01", "room", "back", 1.5, 2.5]);
  assert.equal(named(g, "turnstile").length, 2);
  // porta vista de fora: a folha passa da face de fora da parede (z < minZ)
  g.updateMatrixWorld(true);
  const door = named(g, "door-outside")[0];
  assert.ok(new THREE.Box3().setFromObject(door).min.z < B.minZ);
});

test("teto da entrada chega até a passarela quando ela é mais funda", () => {
  const g = buildEntrance(ent(), B, { rooms: [ent(), aud] });
  g.updateMatrixWorld(true);
  const slab = g.getObjectByName("entrance-ceiling");
  const b = new THREE.Box3().setFromObject(slab);
  assert.ok(b.max.z >= B.minZ + 6 - 0.05, `teto termina em ${b.max.z}`);
});

test("porta fora da escada na entrada de 3 m", () => {
  const g = buildEntrance(ent(), B, { rooms: [ent(), aud] });
  g.updateMatrixWorld(true);
  const door = new THREE.Box3().setFromObject(g.getObjectByName("door-inside"));
  const stair = new THREE.Box3().setFromObject(g.getObjectByName("stair"));
  assert.ok(door.min.x >= stair.max.x - 0.05 || door.max.x <= stair.min.x + 0.05, `porta ${door.min.x}…${door.max.x}, escada ${stair.min.x}…${stair.max.x}`);
});
