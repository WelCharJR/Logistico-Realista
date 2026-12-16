import test from "node:test";
import assert from "node:assert/strict";
import { arrivalTarget } from "./cameraRig.js";

const overview = { x: 1, z: -7, radius: 52, angle: 0.63 };

test("chegada pelo teto: desce até a vista padrão mantendo o ângulo de quem chega (sem meia-volta)", () => {
  assert.deepEqual(arrivalTarget(overview, 60, { x: 1, z: -7, radius: 65, angle: -2.5 }), { x: 1, z: -7, radius: 60, angle: -2.5 });
});

test("chegada sem vista de partida: vista padrão inteira", () => {
  assert.deepEqual(arrivalTarget(overview, 60, {}), { x: 1, z: -7, radius: 60, angle: 0.63 });
});
