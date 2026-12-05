import test from "node:test";
import assert from "node:assert/strict";
import { viewOffsetFor } from "./viewInset.js";

test("sem folha por cima: câmera normal", () => {
  assert.equal(viewOffsetFor(400, 800, 0), null);
});

test("folha de 300px: o centro da vista sobe 150px (meio da área livre acima da folha)", () => {
  assert.deepEqual(viewOffsetFor(400, 800, 300), { fullW: 400, fullH: 800, x: 0, y: 150, w: 400, h: 800 });
});
