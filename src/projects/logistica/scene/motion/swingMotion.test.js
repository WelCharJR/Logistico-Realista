import test from "node:test";
import assert from "node:assert/strict";
import { SWING, createSwing, stepSwing, nudgeSwing, swingAtRest } from "./swingMotion.js";

const run = (s, xAt, ms, L = 0.12) => {
  let min = 0, max = 0;
  for (let t = 0; t <= ms; t += 16) {
    stepSwing(s, xAt(t), L, 0.016);
    min = Math.min(min, s.angle);
    max = Math.max(max, s.angle);
  }
  return { min, max };
};

test("parada no lugar: não balança", () => {
  const s = createSwing();
  const { min, max } = run(s, () => 0.3, 1000);
  assert.equal(min, 0);
  assert.equal(max, 0);
  assert.ok(swingAtRest(s));
});

test("arrastar para a direita: a ferramenta fica para trás (meio para a esquerda), passa do meio e assenta", () => {
  const s = createSwing();
  const first = run(s, (t) => Math.min(0.3, t / 1000), 300); // 30 cm em 0,3 s
  assert.ok(first.min < -0.05, `ficou para trás: ${first.min}`);
  const after = run(s, () => 0.3, 600);
  assert.ok(after.max > 0.02, `passou do meio: ${after.max}`);
  run(s, () => 0.3, 5000);
  assert.ok(swingAtRest(s));
});

test("tranco enorme (voltar ao lugar de uma vez) não passa do limite do gancho", () => {
  const s = createSwing();
  const { min, max } = run(s, (t) => (t < 100 ? 0 : 0.8), 2000);
  assert.ok(min >= -SWING.maxAngle && max <= SWING.maxAngle);
});

test("empurrãozinho do mouse: balança um pouco e para", () => {
  const s = createSwing();
  stepSwing(s, 0, 0.12, 0.016);
  nudgeSwing(s, 1);
  const { max } = run(s, () => 0, 400);
  assert.ok(max > 0.02 && max < 0.15, `balanço pequeno: ${max}`);
  run(s, () => 0, 5000);
  assert.ok(swingAtRest(s));
});
