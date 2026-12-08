import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildAnnex } from "./buildAnnex.js";
import { wallBlocks } from "../../domain/rooms/block.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 });
const R = (o) => ({ id: "SL-01", type: "copa", name: "Copa", wall: "back", x: -20, length: 6, depth: 6, floor: 0, ...o });
const build = (rooms) => buildAnnex(wallBlocks(rooms, B)[0], rooms, B);
const all = (g, name) => {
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

test("vãos fechados: parede de dentro entre as peças", () => {
  const g = build([R(), R({ id: "SL-02", x: 10 })]);
  const gaps = all(g, "annex-gap-wall").map(bb);
  assert.ok(gaps.some((b) => b.min.x <= -17 + 0.05 && b.max.x >= 7 - 0.05), "vão −17…7 fechado");
  assert.ok(gaps.every((b) => Math.abs((b.min.z + b.max.z) / 2 - (-22 + 6)) < 0.3));
  assert.equal(all(g, "annex-end").length, 2);
});

test("um andar sem sala de cima; dois com, com faixa de janelas e corredor", () => {
  const one = build([R()]);
  assert.equal(all(one, "annex-glass").length, 0);
  assert.ok(Math.abs(bb(all(one, "annex-roof")[0]).max.y - 3.5) < 0.35);
  const ent = R({ id: "SL-05", type: "entrada", x: -25, length: 3 });
  const up = R({ id: "SL-02", type: "auditorio", x: -16, length: 14, floor: 1, ownStair: false, separate: false });
  const two = build([ent, up, R({ id: "SL-03", x: 0 })]);
  assert.ok(all(two, "annex-glass").length >= 1);
  assert.ok(Math.abs(bb(all(two, "annex-roof")[0]).max.y - 7) < 0.35);
  assert.equal(all(two, "corridor-floor").length, 1);
  assert.ok(all(two, "annex-slab").length >= 1);
});

test("parede da frente: o vão da laje fica em cima da escada da entrada", async () => {
  const { buildEntrance } = await import("./buildEntrance.js");
  const ent = R({ id: "SL-05", type: "entrada", wall: "front", x: -10, length: 4 });
  const up = R({ id: "SL-02", type: "auditorio", wall: "front", x: 5, length: 14, floor: 1, ownStair: false, separate: false });
  const rooms = [ent, up];
  const g = buildAnnex(wallBlocks(rooms, B)[0], rooms, B);
  const stair = bb(buildEntrance(ent, B, { rooms }).getObjectByName("stair"));
  const slabs = all(g, "annex-slab").map(bb);
  const sx = (stair.min.x + stair.max.x) / 2;
  assert.ok(slabs.every((s) => sx < s.min.x - 0.05 || sx > s.max.x + 0.05), `laje por cima da escada em x ${sx}`);
});
