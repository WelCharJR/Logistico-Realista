import test from "node:test";
import assert from "node:assert/strict";
import { partSpec } from "../partSpec.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
const inch = (v) => v * 25.4;

test("AN3-5A: 10-32, 21/32\" de comprimento, pega 1/4\", sem furo", () => {
  const s = partSpec("AN3-5A");
  assert.equal(s.kind, "bolt");
  assert.equal(s.thread, "10-32");
  near(s.dims.diameter, inch(3 / 16));
  near(s.dims.length, inch(21 / 32));
  near(s.dims.grip, inch(0.25));
  near(s.dims.head, inch(0.371));
  near(s.dims.headHeight, inch(0.125));
  assert.equal(s.drilled, false);
});

test("AN: furo na haste sem 'A', material pela letra, outros diâmetros", () => {
  assert.equal(partSpec("AN4-10").drilled, true);
  const c = partSpec("AN6C6");
  near(c.dims.length, inch(53 / 64));
  near(c.dims.grip, inch(3 / 16));
  near(c.dims.head, inch(9 / 16));
  assert.match(c.finish.label, /inox/i);
  near(partSpec("AN8-20A").dims.length, inch(2 + 3 / 32));
  assert.match(partSpec("AN5DD10A").finish.label, /alumínio/i);
  assert.equal(partSpec("AN7-10").status, "unknownSize");
  assert.equal(partSpec("AN4-9").status, "unknownSize");
});

test("MS24693: parafuso escareado 100° pela tabela de dash", () => {
  const a = partSpec("MS24693-C4");
  assert.equal(a.kind, "screw");
  assert.equal(a.thread, "4-40");
  near(a.dims.length, inch(0.375));
  near(a.dims.head, inch(0.225));
  near(a.dims.headHeight, inch(0.049));
  const b = partSpec("MS24693C274");
  assert.equal(b.thread, "10-32");
  near(b.dims.length, inch(0.75));
  assert.ok(b.approx.includes("headHeight"));
  assert.equal(partSpec("MS24693C999").status, "unknownSize");
});

test("famílias conhecidas ainda sem tabela não inventam medida", () => {
  for (const c of ["NAS6204-8", "MS27039-1-08", "HL10-6-4"]) assert.equal(partSpec(c).status, "unknownSize", c);
});
