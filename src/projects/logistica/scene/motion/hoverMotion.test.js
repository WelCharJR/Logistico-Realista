import test from "node:test";
import assert from "node:assert/strict";
import {

  cubicBezier,
  easeOut,
  createTween,
  valueAt,
  retarget,
  MOTION,
} from "./hoverMotion.js";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

test("constantes seguem o design", () => {
  assert.equal(MOTION.pullDistance, 0.28);
  assert.equal(MOTION.reducedPullDistance, 0.12);
  assert.equal(MOTION.pullMs, 180);
});

test("curvas e tween: bezier, easeOut, valueAt e retarget sem salto", () => {
  // cubicBezier começa em 0, termina em 1 e nunca recua
  {
    const f = cubicBezier(0.23, 1, 0.32, 1);
    near(f(0), 0);
    near(f(1), 1);
    let prev = 0;
    for (let i = 1; i <= 100; i++) {
      const v = f(i / 100);
      assert.ok(v >= prev - 1e-9, `recuou em ${i / 100}`);
      prev = v;
    }
  }
  // easeOut é forte no começo (25% do tempo já passa de 50% do caminho)
  {
    assert.ok(easeOut(0.25) > 0.5);
  }
  // valueAt: antes do início fica no valor inicial, depois do fim no final
  {
    const t = createTween(0);
    retarget(t, 1, 100, 180);
    assert.equal(valueAt(t, 50), 0);
    assert.equal(valueAt(t, 100), 0);
    assert.equal(valueAt(t, 280), 1);
    assert.equal(valueAt(t, 999), 1);
    const mid = valueAt(t, 190);
    assert.ok(mid > 0.5 && mid < 1, `meio = ${mid}`);
  }
  // retarget no meio do movimento parte do valor atual, sem salto
  {
    const t = createTween(0);
    retarget(t, 1, 0, 180);
    const before = valueAt(t, 60);
    retarget(t, 0, 60, 180);
    near(valueAt(t, 60), before, 1e-9);
    assert.equal(valueAt(t, 240), 0);
  }
});
