import test from "node:test";
import assert from "node:assert/strict";
import { createLoadTracker } from "./loadTracker.js";

test("loadTracker: conta o que começou e o que terminou (inclusive o que falhou) e avisa", async () => {
  const t = createLoadTracker();
  const seen = [];
  t.subscribe(() => seen.push({ ...t.get() }));
  let ok, no;
  t.track(new Promise((r) => (ok = r)));
  const failing = t.track(new Promise((_, r) => (no = r)));
  failing.catch(() => {});
  assert.deepEqual(t.get(), { started: 2, done: 0 });
  ok();
  no(new Error("404"));
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(t.get(), { started: 2, done: 2 });
  assert.equal(seen.length, 4);
});
