import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildEntrance } from "./buildEntrance.js";
import { buildRoom } from "./buildRoom.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 });
const ent = (o) => ({ id: "SL-01", type: "entrada", name: "Entrada", wall: "back", x: -20, length: 3, depth: 6, floor: 0, ...o });
const aud = { id: "SL-02", type: "auditorio", name: "Auditório", wall: "back", x: 5, length: 14, depth: 6, floor: 1, ownStair: false, separate: false };
const named = (g, name) => {
  const out = [];
  g.traverse((o) => o.name === name && out.push(o));
  return out;
};
const bb = (o) => {
  let r = o;
  while (r.parent) r = r.parent;
  r.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o);
};

test("escada só quando o bloco da parede tem andar de cima", () => {
  assert.equal(named(buildEntrance(ent(), B, { rooms: [ent()] }), "stair").length, 0);
  const up = buildEntrance(ent(), B, { rooms: [ent(), aud] });
  assert.equal(named(up, "stair").length, 1);
  assert.equal(up.userData.stair, true);
  assert.equal(buildEntrance(ent(), B, { rooms: [ent(), { ...aud, wall: "front" }] }).userData.stair, false);
});

test("catraca na linha da parede de dentro", () => {
  const g = buildEntrance(ent(), B, { rooms: [] });
  g.updateMatrixWorld(true);
  const ts = named(g, "turnstile");
  assert.equal(ts.length, 2);
  for (const t of ts) {
    const b = bb(t);
    assert.ok(Math.abs((b.min.z + b.max.z) / 2 - (-22 + 6)) <= 0.6, `catraca em z ${(b.min.z + b.max.z) / 2}`);
  }
  assert.equal(named(buildEntrance(ent({ length: 8 }), B, { rooms: [] }), "turnstile").length, 4);
});

test("porta por fora da parede e fora da escada; buildRoom delega", () => {
  const g = buildRoom(ent(), B, { rooms: [ent(), aud] });
  assert.equal(g.userData.kind, "room");
  const door = bb(named(g, "door-outside")[0]);
  assert.ok(door.min.z < B.minZ);
  const stair = bb(named(g, "stair")[0]);
  assert.ok(door.min.x >= stair.max.x - 0.05 || door.max.x <= stair.min.x + 0.05);
});
