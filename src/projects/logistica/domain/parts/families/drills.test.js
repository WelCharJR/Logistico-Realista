import test from "node:test";
import assert from "node:assert/strict";
import { partSpec } from "../partSpec.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test("broca por fração", () => {
  const s = partSpec("DR-1/4");
  assert.equal(s.kind, "drill");
  near(s.dims.diameter, 6.35);
  assert.ok(s.approx.includes("length") && s.approx.includes("flute"));
});

test("broca em mm, com ponto ou vírgula", () => {
  near(partSpec("DR-3.2").dims.diameter, 3.2);
  near(partSpec("dr-3,2mm").dims.diameter, 3.2);
  near(partSpec("DR-3MM").dims.diameter, 3);
});

test("broca numerada não é reconhecida; cleco fica para depois", () => {
  assert.equal(partSpec("DR-30").status, "unknownSize");
  assert.equal(partSpec("CL-332").status, "unknown");
});
