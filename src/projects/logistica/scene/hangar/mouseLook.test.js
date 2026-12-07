import test from "node:test";
import assert from "node:assert/strict";
import { mouseMode, freeLook, wheelZoom } from "./mouseLook.js";

test("mouse: esquerdo desliza pelo chão; direito, do meio ou Shift+esquerdo giram", () => {
  assert.equal(mouseMode({ button: 0, pointerType: "mouse" }), "pan");
  assert.equal(mouseMode({ button: 0, pointerType: "pen" }), "pan");
  assert.equal(mouseMode({ button: 2, pointerType: "mouse" }), "turn");
  assert.equal(mouseMode({ button: 1, pointerType: "mouse" }), "turn");
  assert.equal(mouseMode({ button: 0, shiftKey: true, pointerType: "mouse" }), "turn");
  assert.equal(mouseMode({ button: 3, pointerType: "mouse" }), null);
  assert.equal(mouseMode({ button: 2, pointerType: "touch" }), null);
  assert.equal(mouseMode({ button: 0, pointerType: "touch" }), "orbit");
});

test("de perto do gaveteiro/pescador o esquerdo volta ao giro antigo (vertical aproxima), sem inclinar", () => {
  assert.equal(mouseMode({ button: 0, pointerType: "mouse", closeUp: true }), "orbit");
});

function rigStub() {
  const calls = { pan: [], tilt: [] };
  const controls = { angle: 0, angleGoal: 0, radius: 20, radiusGoal: 20 };
  return { calls, controls, rig: { pan: (dx, dz, b) => calls.pan.push([dx, dz, b]), tiltBy: (d) => calls.tilt.push(d) } };
}

test("girar: x gira, y inclina", () => {
  const { calls, controls, rig } = rigStub();
  const turn = freeLook("turn", { dx: 100, dy: -30 }, { controls, rig, viewportH: 800, bounds: {} });
  assert.ok(Math.abs(controls.angle - -0.6) < 1e-9);
  assert.equal(turn, controls.angle - 0);
  assert.deepEqual(calls.tilt, [-30]);
});

test("deslizar: o chão acompanha o mouse dentro do galpão", () => {
  const { calls, controls, rig } = rigStub();
  const b = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
  freeLook("pan", { dx: 0, dy: 100 }, { controls, rig, viewportH: 800, bounds: b });
  assert.equal(calls.pan.length, 1);
  assert.equal(calls.pan[0][2], b);
  assert.ok(calls.pan[0][1] < 0); // puxar o chão para baixo leva o alvo para longe da câmera (como o dedo)
});

test("rodinha: para frente aproxima, para trás afasta, mirando no ponto sob o mouse", () => {
  const clamp = (r) => Math.max(9, Math.min(100, r));
  const near = wheelZoom({ target: { x: 0, z: 0 }, radius: 40, point: { x: 10, z: 0 }, deltaY: -100, clamp });
  assert.ok(near.radius < 40);
  assert.ok(near.target.x > 0 && near.target.x < 10); // o alvo anda em direção ao cursor
  const far = wheelZoom({ target: { x: 0, z: 0 }, radius: 40, point: { x: 10, z: 0 }, deltaY: 100, clamp });
  assert.ok(far.radius > 40);
  const stuck = wheelZoom({ target: { x: 0, z: 0 }, radius: 9, point: { x: 10, z: 0 }, deltaY: -100, clamp });
  assert.deepEqual(stuck, { radius: 9, target: { x: 0, z: 0 } }); // no limite não arrasta o alvo
  const noFloor = wheelZoom({ target: { x: 1, z: 2 }, radius: 40, point: null, deltaY: -100, clamp });
  assert.deepEqual(noFloor.target, { x: 1, z: 2 });
});
