import test from "node:test";
import assert from "node:assert/strict";
import { guardedUpdate } from "./readOnly.js";

test("só ver: a mudança não passa (valor ou função)", () => {
  const prev = { a: 1 };
  assert.equal(guardedUpdate(true, prev, { a: 2 }), prev);
  assert.equal(guardedUpdate(true, prev, (p) => ({ ...p, a: 3 })), prev);
  assert.deepEqual(guardedUpdate(false, prev, { a: 2 }), { a: 2 });
  assert.deepEqual(guardedUpdate(false, prev, (p) => ({ ...p, a: p.a + 1 })), { a: 2 });
});
