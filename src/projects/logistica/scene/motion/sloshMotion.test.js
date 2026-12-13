import test from "node:test";
import assert from "node:assert/strict";
import { SLOSH, createSlosh, sloshAtRest, stepSlosh } from "./sloshMotion.js";

// a caixa sai 0,28 m em 0,18 s (como no hover) e para
const pull = (t) => 0.28 * Math.min(1, t / 0.18) ** 0.5;

test("puxar a caixa: o monte fica para trás, depois passa para a frente e assenta", () => {
  const s = createSlosh();
  let min = 0, max = 0, t = 0;
  const dt = 1 / 60;
  for (; t < 0.18; t += dt) min = Math.min(min, stepSlosh(s, pull(t), 0, dt));
  for (; t < 0.6; t += dt) max = Math.max(max, stepSlosh(s, pull(t), 0, dt));
  for (; t < 3; t += dt) stepSlosh(s, pull(t), 0, dt);
  assert.ok(min < -0.02, "inclinou para trás: " + min);
  assert.ok(max > 0.01, "balançou para a frente: " + max);
  assert.ok(sloshAtRest(s), "assentou: " + s.lean);
});

test("caixa aberta inclinada: o monte escorrega para a frente e fica lá; nunca passa dos limites", () => {
  const s = createSlosh();
  for (let t = 0; t < 3; t += 1 / 60) stepSlosh(s, 0, 0.16, 1 / 60);
  assert.ok(Math.abs(s.lean - 0.16 * SLOSH.slide) < 0.01);
  const hard = createSlosh();
  for (let i = 0; i < 60; i++) {
    const lean = stepSlosh(hard, i % 2 ? 0.5 : 0, 0, 1 / 60);
    assert.ok(lean >= SLOSH.back && lean <= SLOSH.front);
  }
});
