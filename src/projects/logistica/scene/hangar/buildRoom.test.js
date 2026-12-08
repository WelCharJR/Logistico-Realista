import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildRoom, plateText, windowCount } from "./buildRoom.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 });
const room = (o) => ({ id: "SL-01", type: "copa", name: "Copa", wall: "back", x: 5, length: 6, depth: 4, floor: 0, ...o });
const box = (g) => {
  g.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(g);
};
const near = (a, b, tol = 0.15) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);

test("copa 6×4 no fundo: encostada na parede, 3,5 m de altura", () => {
  const b = box(buildRoom(room(), B));
  near(b.max.x - b.min.x, 6);
  near(b.min.z, -22, 0.01);
  near(b.max.z - b.min.z, 4, 0.1);
  near(b.max.y, 3.5);
});

test("sala da frente gira e encosta em maxZ", () => {
  const b = box(buildRoom(room({ wall: "front", x: 10 }), B));
  near(b.max.z, 22, 0.01);
  near((b.min.x + b.max.x) / 2, 10, 0.2);
});

test("sala de cima: até 7 m; colunas só onde não há sala embaixo", () => {
  const up = room({ floor: 1, length: 8 });
  const g = buildRoom(up, B, { rooms: [up] });
  near(box(g).max.y, 7);
  assert.equal(g.userData.columns, 2);
  const under = room({ id: "SL-02", x: 5, length: 10 });
  assert.equal(buildRoom(up, B, { rooms: [up, under] }).userData.columns, 0);
  assert.equal(buildRoom(room(), B).userData.columns, 0);
});

test("identidade para clicar e fachada para o corte", () => {
  const g = buildRoom(room(), B);
  assert.equal(g.userData.id, "SL-01");
  assert.equal(g.userData.kind, "room");
  assert.ok(g.userData.cut.isGroup);
});

test("placa: corta nome longo com reticências contando letras (emoji inteiro)", () => {
  assert.equal(plateText("Copa"), "Copa");
  const long = "Sala dos supervisores do turno da noite ☕☕";
  const t = plateText(long);
  assert.equal([...t].length, 28);
  assert.ok(t.endsWith("…"));
  assert.equal(windowCount(3), 0);
  assert.equal(windowCount(10), 2);
  assert.equal(windowCount(20), 4);
});

test("sala de cima sem escada própria não desenha escada; varanda some onde passa a passarela", () => {
  const up = room({ id: "SL-02", type: "auditorio", x: 5, length: 14, depth: 6, floor: 1 });
  const count = (g, name) => {
    let n = 0;
    g.traverse((o) => o.name === name && n++);
    return n;
  };
  assert.equal(count(buildRoom({ ...up, ownStair: true }, B, { rooms: [] }), "stair"), 1);
  assert.equal(count(buildRoom({ ...up, ownStair: false }, B, { rooms: [] }), "stair"), 0);
  assert.equal(count(buildRoom({ ...up, ownStair: false }, B, { rooms: [] }), "balcony"), 1);
  const e = { id: "SL-05", type: "entrada", name: "Entrada", wall: "back", x: -20, length: 3, depth: 5, floor: 0 };
  assert.equal(count(buildRoom({ ...up, ownStair: false }, B, { rooms: [e] }), "balcony"), 0);
});
