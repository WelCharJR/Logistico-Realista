import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { toolSilhouette, polygonArea, insidePolygon, SILHOUETTE } from "./toolSilhouette.js";

// Modelo na caixa 1×1×1 (base em y = 0, centrado em x e z), como os de toolModels.
function unitModel(parts) {
  const g = new THREE.Group();
  for (const [sx, sz, x, z] of parts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 1, sz));
    m.position.set(x, 0.5, z);
    g.add(m);
  }
  return g;
}

// Wel: o recorte da espuma no formato exato da ferramenta.
test("caixa: contorno é o retângulo com a folga em volta", () => {
  const poly = toolSilhouette(unitModel([[1, 1, 0, 0]]), [0.2, 0.05, 0.1]);
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  const c = SILHOUETTE.clearance;
  assert.ok(Math.abs(Math.min(...xs) + 0.1 + c) <= SILHOUETTE.cell, "esquerda " + Math.min(...xs));
  assert.ok(Math.abs(Math.max(...xs) - 0.1 - c) <= SILHOUETTE.cell);
  assert.ok(Math.abs(Math.max(...zs) - 0.05 - c) <= SILHOUETTE.cell);
  const area = polygonArea(poly);
  assert.ok(Math.abs(area - (0.2 + 2 * c) * (0.1 + 2 * c)) < 0.0008, "área " + area);
  assert.ok(poly.length <= 12, "simplificado: " + poly.length + " pontos");
});

test("forma em L: o canto vazio do L continua com espuma", () => {
  // barra comprida embaixo (z+) e um braço subindo à esquerda (z-)
  const model = unitModel([
    [1, 0.3, 0, 0.35],
    [0.3, 0.7, -0.35, -0.15],
  ]);
  const poly = toolSilhouette(model, [0.3, 0.05, 0.2]);
  assert.ok(insidePolygon([-0.1, 0.07], poly), "barra");
  assert.ok(insidePolygon([-0.1, -0.06], poly), "braço");
  assert.ok(!insidePolygon([0.08, -0.06], poly), "canto vazio do L fica fora do recorte");
  const area = polygonArea(poly);
  assert.ok(area < 0.3 * 0.2 * 0.75, "bem menor que o retângulo: " + area);
});

test("modelo sem malhas: sem contorno (a espuma usa o retângulo)", () => {
  assert.equal(toolSilhouette(new THREE.Group(), [0.2, 0.05, 0.1]), null);
});

test("a escala e a posição do próprio modelo contam (normalização para a caixa 1×1×1)", () => {
  const inner = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 4));
  inner.position.set(3, 0.125, -1);
  const fitted = new THREE.Group();
  fitted.add(inner);
  fitted.scale.set(2, 4, 0.25);
  fitted.position.set(-6, 0, 0.25);
  const parent = new THREE.Group();
  parent.position.set(50, 0, 50); // onde estiver na cena não importa
  parent.add(fitted);
  const poly = toolSilhouette(fitted, [0.2, 0.05, 0.1]);
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  assert.ok(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2) < SILHOUETTE.cell, "centrado em x");
  assert.ok(Math.abs((Math.min(...zs) + Math.max(...zs)) / 2) < SILHOUETTE.cell, "centrado em z");
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 0.2 - 2 * SILHOUETTE.clearance) <= 2 * SILHOUETTE.cell);
});
