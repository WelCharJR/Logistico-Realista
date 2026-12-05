import { test } from "node:test";
import assert from "node:assert/strict";
import { createDoubleTap } from "./doubleTap.js";

const tap = (t, x = 100, y = 100, pointerType = "touch") => ({ pointerType, clientX: x, clientY: y, timeStamp: t });

test("dois toques rápidos no mesmo lugar contam como duplo toque", () => {
  const isDouble = createDoubleTap();
  assert.equal(isDouble(tap(0)), false);
  assert.equal(isDouble(tap(250, 110, 108)), true);
});

test("o terceiro toque começa de novo (não vira outro duplo)", () => {
  const isDouble = createDoubleTap();
  isDouble(tap(0));
  isDouble(tap(200));
  assert.equal(isDouble(tap(400)), false);
});

test("toques demorados ou longe um do outro não contam", () => {
  const isDouble = createDoubleTap();
  isDouble(tap(0));
  assert.equal(isDouble(tap(400)), false);
  assert.equal(isDouble(tap(500, 200, 100)), false);
});

test("mouse nunca conta (o navegador já manda o dblclick)", () => {
  const isDouble = createDoubleTap();
  isDouble(tap(0, 100, 100, "mouse"));
  assert.equal(isDouble(tap(100, 100, 100, "mouse")), false);
});
