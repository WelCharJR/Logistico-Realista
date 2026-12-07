import test from "node:test";
import assert from "node:assert/strict";
import { mouseMode, freeLook } from "./mouseLook.js";

test("mouse (como no pátio): esquerdo gira e inclina; direito ou do meio desliza pelo chão", () => {
  assert.equal(mouseMode({ button: 0, pointerType: "mouse" }), "turn");
  assert.equal(mouseMode({ button: 0, pointerType: "pen" }), "turn");
  assert.equal(mouseMode({ button: 2, pointerType: "mouse" }), "pan");
  assert.equal(mouseMode({ button: 1, pointerType: "mouse" }), "pan");
  assert.equal(mouseMode({ button: 0, shiftKey: true, pointerType: "mouse" }), "pan");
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
