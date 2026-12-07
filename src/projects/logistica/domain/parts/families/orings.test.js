import test from "node:test";
import assert from "node:assert/strict";
import { partSpec } from "../partSpec.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test("NAS1611: diâmetro interno e seção pela tabela AS568", () => {
  const a = partSpec("NAS1611-010");
  assert.equal(a.kind, "oring");
  near(a.dims.id, 0.239 * 25.4);
  near(a.dims.section, 0.07 * 25.4);
  const b = partSpec("NAS1611-102");
  near(b.dims.id, 0.049 * 25.4);
  near(b.dims.section, 0.103 * 25.4);
  const c = partSpec("NAS1611-475");
  near(c.dims.id, 25.94 * 25.4);
  near(c.dims.section, 0.275 * 25.4);
});

test("NAS1611 de número inexistente", () => {
  assert.equal(partSpec("NAS1611-999").status, "unknownSize");
});
