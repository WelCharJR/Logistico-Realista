import test from "node:test";
import assert from "node:assert/strict";
import { PAN, TILT, classifyTouch, clampTarget, clampTilt, panDelta, twoFinger } from "./gestures.js";

test("toque que escorrega pouco ainda é toque; arrastar ou demorar não", () => {
  assert.equal(classifyTouch({ dx: 6, dy: 5, ms: 200 }), "tap");
  assert.equal(classifyTouch({ dx: 30, dy: 0, ms: 100 }), "drag");
  assert.equal(classifyTouch({ dx: 2, dy: 2, ms: 900 }), "drag");
});

test("o chão acompanha o dedo", () => {
  assert.ok(panDelta(0, -100, 0, 10, 1000).dz > 0);
  assert.ok(panDelta(100, 0, 0, 10, 1000).dx < 0);
  const p = panDelta(0, -100, 0, 10, 1000);
  assert.ok(Math.abs(Math.hypot(p.dx, p.dz) - 1.1) < 1e-9);
  assert.equal(PAN.factor, 1.1);
});

const pt = (x, y) => ({ x, y });
test("dois dedos: pinça, giro, inclinação e o primeiro quadro neutro", () => {
  assert.equal(twoFinger([pt(0, 0), pt(200, 0)], [pt(50, 0), pt(150, 0)]).zoom, 2);
  const r = twoFinger([pt(0, 0), pt(100, 0)], [pt(50, -50), pt(50, 50)]).rotate;
  assert.ok(Math.abs(Math.abs(r) - Math.PI / 2) < 1e-6);
  const t = twoFinger([pt(0, 100), pt(100, 100)], [pt(0, 80), pt(100, 80)]);
  assert.equal(t.tilt, -20);
  assert.deepEqual(t.pan, { x: 0, y: 0 });
  const same = [pt(10, 10), pt(90, 30)];
  assert.deepEqual(twoFinger(same, same), { zoom: 1, rotate: 0, tilt: 0, pan: { x: 0, y: 0 } });
});

test("dois dedos andando juntos sem ser vertical: arrasta, não inclina", () => {
  const g = twoFinger([pt(0, 0), pt(100, 0)], [pt(30, 0), pt(130, 0)]);
  assert.equal(g.tilt, 0);
  assert.deepEqual(g.pan, { x: 30, y: 0 });
});

test("alvo preso dentro do hangar e inclinação nos limites", () => {
  assert.deepEqual(clampTarget({ x: 99, z: -99 }, { minX: -30, maxX: 30, minZ: -22, maxZ: 22 }), { x: 30, z: -22 });
  assert.equal(clampTilt(10), TILT.max);
  assert.equal(clampTilt(0.1), TILT.min);
  assert.equal(TILT.min, 0.58);
  assert.equal(TILT.max, 6);
});

test("arrasto rápido que volta perto do início não é toque", () => {
  assert.equal(classifyTouch({ dx: 2, dy: 1, ms: 200, maxDist: 40 }), "drag");
  assert.equal(classifyTouch({ dx: 2, dy: 1, ms: 200, maxDist: 8 }), "tap");
});
