import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCode, inch } from "./partCode.js";

test("código em minúsculas, com espaços ou traços diferentes vira o canônico", () => {
  assert.equal(normalizeCode(" an960 -10 "), "AN960-10");
  assert.equal(normalizeCode("AN960 – 10"), "AN960-10");
  assert.equal(normalizeCode("ms21042l3"), "MS21042L3");
  assert.equal(normalizeCode(undefined), "");
});

test("polegada para mm", () => {
  assert.equal(inch(1), 25.4);
  assert.ok(Math.abs(inch(0.063) - 1.6002) < 1e-9);
});
