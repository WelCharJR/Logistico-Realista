import test from "node:test";
import assert from "node:assert/strict";
import { clampRadius, orbitZoomStep, ZOOM } from "./zoomLimits.js";

// Wel: com a gaveta aberta a câmera ficava presa a uma distância (rodinha) ou pulava para longe (girar).
test("distância da câmera: hangar como antes; gaveta aberta deixa chegar perto", () => {
  assert.equal(clampRadius(2, { maxRadius: 200 }), ZOOM.min);
  assert.equal(ZOOM.min, 9);
  assert.equal(clampRadius(2, { maxRadius: 200, orbit: true }), ZOOM.orbitMin);
  assert.equal(ZOOM.orbitMin, 28);
  assert.equal(clampRadius(500, { maxRadius: 200 }), 200);
  assert.equal(clampRadius(2, { maxRadius: 200, closeUp: true }), 2);
  assert.equal(clampRadius(2, { maxRadius: 200, closeUp: true, orbit: true }), 2, "girar perto da gaveta não afasta");
  assert.equal(clampRadius(0.3, { maxRadius: 200, closeUp: true }), ZOOM.drawerMin);
});

test("arrastar para afastar perto da gaveta é proporcional à distância", () => {
  assert.equal(orbitZoomStep(10, 30, false), 0.8);
  assert.ok(Math.abs(orbitZoomStep(10, 2, true) - 0.8 * (2 / 30)) < 1e-9);
});
