import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildRoom, plateText, windowCount } from "./buildRoom.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 });
const room = (o) => ({ id: "SL-01", type: "copa", name: "Copa", wall: "back", x: 5, length: 6, depth: 6, floor: 0, ...o });
const box = (o) => {
  let r = o;
  while (r.parent) r = r.parent;
  r.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o);
};
const near = (a, b, tol = 0.15) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);
const shell = (g) => g.getObjectByName("room-shell");

test("sala do térreo: trecho do bloco, da parede de fora até a de dentro, um andar", () => {
  const b = box(shell(buildRoom(room(), B)));
  near(b.max.x - b.min.x, 6);
  near(b.min.z, -22, 0.05);
  near(b.max.z, -22 + 6, 0.1);
  near(b.max.y, 3.5);
});

test("sala da frente gira e encosta em maxZ", () => {
  const b = box(shell(buildRoom(room({ wall: "front", x: 10 }), B)));
  near(b.max.z, 22, 0.05);
  near(b.min.z, 22 - 6, 0.1);
});

test("sala de cima: fundo depth − 1,5 (corredor na frente); separada: depth", () => {
  const up = room({ type: "auditorio", floor: 1, length: 8, ownStair: false, separate: false });
  const a = box(shell(buildRoom(up, B, { rooms: [up] })));
  near(a.min.y, 3.5, 0.2);
  near(a.max.y, 7, 0.2);
  near(a.max.z, -22 + 4.5, 0.1);
  const sep = box(shell(buildRoom({ ...up, separate: true }, B, { rooms: [] })));
  near(sep.max.z, -22 + 6, 0.1);
});

test("escada própria só quando ligada; sem varanda nem colunas", () => {
  const up = room({ type: "auditorio", x: 5, length: 14, floor: 1 });
  const count = (g, name) => {
    let n = 0;
    g.traverse((o) => o.name === name && n++);
    return n;
  };
  assert.equal(count(buildRoom({ ...up, ownStair: true }, B, { rooms: [] }), "stair"), 1);
  const g = buildRoom({ ...up, ownStair: false }, B, { rooms: [] });
  assert.equal(count(g, "stair"), 0);
  assert.equal(count(g, "balcony"), 0);
  assert.equal(g.userData.columns, 0);
});

test("identidade para clicar", () => {
  const g = buildRoom(room(), B);
  assert.deepEqual([g.userData.id, g.userData.kind, g.userData.wall, g.userData.halfX, g.userData.halfZ], ["SL-01", "room", "back", 3, 3]);
});

test("placa: corta nome longo com reticências contando letras (emoji inteiro)", () => {
  assert.equal(plateText("Copa"), "Copa");
  const long = "Sala de reuniões da supervisão 🛠️ técnica";
  assert.equal([...plateText(long)].length, 28);
  assert.ok(plateText(long).endsWith("…"));
  assert.equal(windowCount(3), 0);
  assert.equal(windowCount(20), 4);
});
