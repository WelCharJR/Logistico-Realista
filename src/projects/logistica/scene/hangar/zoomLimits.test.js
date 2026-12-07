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

test("aproximar cabe na tela: PC igual; celular em pé afasta; folha aberta também conta", async () => {
  const { fitRadius } = await import("./zoomLimits.js");
  assert.equal(fitRadius(2, { width: 1440, height: 900 }), 2); // PC: nada muda
  assert.equal(fitRadius(11, { width: 844, height: 390 }), 11); // celular deitado: largo como o PC
  const tall = fitRadius(2, { width: 390, height: 844 });
  assert.ok(tall > 4 && tall < 5, "celular em pé: o objeto precisa caber na largura estreita (" + tall + ")");
  const sheet = fitRadius(2, { width: 844, height: 390, inset: 180 });
  assert.ok(sheet > 2, "folha cobrindo metade da altura: afasta para caber em cima dela (" + sheet + ")");
  assert.ok(fitRadius(2, { width: 200, height: 2000 }) <= 2 * 2.6, "nunca mais que 2,6× (tela muito estreita)");
  assert.equal(fitRadius(2, { width: 0, height: 0 }), 2); // tela sem tamanho ainda: não mexe
});
