import test from "node:test";
import assert from "node:assert/strict";
import { BALCONY, corridorColumns, upperAccess, upperCorridors } from "./corridor.js";
import { hallBounds } from "../hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 }, { gates: { start: true, end: true }, docks: 2 });
const ent = (o) => ({ id: "SL-01", type: "entrada", name: "Entrada", wall: "back", x: -20, length: 3, depth: 5, floor: 0, ...o });
const aud = (o) => ({ id: "SL-02", type: "auditorio", name: "Auditório", wall: "back", x: 5, length: 14, depth: 6, floor: 1, ownStair: false, ...o });
const copa = (o) => ({ id: "SL-03", type: "copa", name: "Copa", wall: "back", x: -8, length: 6, depth: 8, floor: 0, ...o });

test("passarela liga entradas e salas de cima da parede", () => {
  assert.equal(BALCONY, 1.2);
  assert.deepEqual(upperCorridors([ent(), aud()], B), [{ wall: "back", minX: -21.5, maxX: 12, depth: 6 }]);
  assert.deepEqual(upperCorridors([ent({ wall: "front" }), aud()], B), []);
  assert.deepEqual(upperCorridors([ent()], B), []);
});

test("colunas: pulam sala do térreo funda e ficam nas pontas", () => {
  const cols = corridorColumns([ent(), aud(), copa()], B);
  const xs = cols.map((c) => (c.rect.minX + c.rect.maxX) / 2);
  assert.ok(xs.every((x) => x <= -11 || x >= -5), `coluna dentro da copa: ${xs}`);
  assert.ok(Math.min(...xs) < -20.5 && Math.max(...xs) > 11, `pontas: ${xs}`);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] <= 6 + 1e-9 || (xs[i - 1] <= -11 && xs[i] >= -5), `vão grande: ${xs}`);
  assert.ok(cols.every((c) => ["SL-01", "SL-02", "SL-03"].includes(c.ownerId)));
  // borda de dentro da passarela: 6 + 1,2 a partir da parede do fundo (minZ = −22)
  assert.ok(cols.every((c) => c.rect.maxZ <= -22 + 6 + BALCONY + 1e-9 && c.rect.minZ >= -22 + 6 + BALCONY - 0.3 - 1e-9));
});

test("passarelas das duas paredes nunca se encontram (hangar mínimo, peças no máximo)", () => {
  const b = hallBounds({ width: 40, depth: 30, height: 8.5 }, { gates: { start: true, end: true }, docks: 0 });
  const rooms = ["back", "front"].flatMap((wall, i) => [ent({ id: `E${i}`, wall, x: -12, depth: 8 }), aud({ id: `A${i}`, wall, x: 5, depth: 8, length: 10 })]);
  const c = upperCorridors(rooms, b);
  assert.equal(c.length, 2);
  assert.ok(c.reduce((s, o) => s + o.depth + BALCONY, 0) < b.depth);
});

test("acesso: escada própria ou entrada na mesma parede", () => {
  assert.equal(upperAccess(aud(), [aud()]), false);
  assert.equal(upperAccess(aud(), [aud(), ent()]), true);
  assert.equal(upperAccess(aud(), [aud(), ent({ wall: "front" })]), false);
  assert.equal(upperAccess(aud({ ownStair: true }), [aud({ ownStair: true })]), true);
});

test("colunas não ficam dentro de sala do térreo mais funda que a passarela começa", () => {
  const cols = corridorColumns([ent(), aud(), copa({ depth: 7 })], B);
  const xs = cols.map((c) => (c.rect.minX + c.rect.maxX) / 2);
  assert.ok(xs.every((x) => x <= -11 || x >= -5), `coluna dentro da copa: ${xs}`);
});
