import test from "node:test";
import assert from "node:assert/strict";
import { BIT_TYPES, bitShape, standardLength, typeOf, wireOf } from "./bitTypes.js";

test("são 11 tipos, cada um com nome, norma e acabamento", () => {
  assert.equal(Object.keys(BIT_TYPES).length, 11);
  for (const t of Object.values(BIT_TYPES)) assert.ok(t.label && t.norm && t.finish, JSON.stringify(t));
  assert.equal(typeOf(undefined), "jobber"); // brocas antigas, sem tipo
  assert.equal(typeOf("sei-la"), "jobber");
});

// Comprimentos de catálogo (DIN 338 / 1897 / 340, NAS 907 tipo J, DIN 333 A).
test("comprimento padrão pelo tipo e diâmetro, como no catálogo", () => {
  assert.deepEqual(standardLength("jobber", 4), { l: 75, flute: 43 });
  assert.deepEqual(standardLength("jobber", 5), { l: 86, flute: 52 });
  assert.equal(standardLength("jobber", 4.5).l, 81); // entre 4 e 5: interpolado
  assert.deepEqual(standardLength("stub", 6), { l: 66, flute: 28 });
  assert.deepEqual(standardLength("long", 3.3), { l: 106, flute: 69 });
  assert.deepEqual(standardLength("ext6", 3.26), { l: 152, flute: 41 }); // #30 × 6"
  assert.deepEqual(standardLength("ext12", 2.49), { l: 305, flute: 35 }); // #40 × 12"
  assert.equal(standardLength("cobalt", 4).l, 75); // cobalto e TiN seguem a DIN 338
  assert.equal(standardLength("center", 2.5).l, 45);
  assert.deepEqual(standardLength("reamer", 6), { l: 93, flute: 26 }); // DIN 212 D Ø6
});

test("número de broca aeronáutica (#40, #30…) quando o diâmetro bate", () => {
  assert.equal(wireOf(3.26), "#30");
  assert.equal(wireOf(2.49), "#40");
  assert.equal(wireOf(4.04), "#21");
  assert.equal(wireOf(3.3), null);
});

test("forma para o 3D: hélice, ponta e partes reais em metros", () => {
  const s = bitShape({ d: 3.26, l: 152, t: "ext6" });
  assert.equal(s.kind, "twist");
  assert.equal(s.point, 135);
  assert.ok(Math.abs(s.flute - 0.041) < 1e-9 && Math.abs(s.length - 0.152) < 1e-9 && Math.abs(s.radius - 0.00163) < 1e-9);
  assert.equal(bitShape({ d: 2.5, l: 45, t: "center" }).kind, "center");
  const c = bitShape({ d: 3.26, l: 45, t: "countersink" });
  assert.equal(c.kind, "countersink");
  assert.equal(c.angle, 100); // escareado aeronáutico
  assert.ok(c.body > c.radius * 2);
  assert.equal(bitShape({ d: 4.8, l: 86, t: "reamer" }).kind, "reamer");
  // comprimento guardado menor que a canaleta da norma: a canaleta cabe na broca
  assert.ok(bitShape({ d: 10, l: 60, t: "long" }).flute <= 0.06 * 0.8);
});
