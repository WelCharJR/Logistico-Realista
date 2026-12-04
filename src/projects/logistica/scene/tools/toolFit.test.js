import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { normalizeTool, fitScale, FIT_STRETCH } from "./toolFit.js";
import { buildToolMesh } from "./toolMeshes.js";
import { TOOL_TYPES } from "../../domain/tools/toolTypes.js";

const sizeOf = (o) => {
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
};

// Wel: na gaveta a ferramenta fica deitada, e os modelos pareciam achatados.
test("modelo em pé é deitado: o lado mais fino fica para cima e o comprido ao longo de x", () => {
  const upright = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1, 0.9)); // em pé, comprido em z
  upright.add(m);
  const fitted = normalizeTool(upright);
  const s = sizeOf(fitted);
  assert.ok(Math.abs(s.x - 1) < 1e-6 && Math.abs(s.y - 1) < 1e-6 && Math.abs(s.z - 1) < 1e-6, "caixa unitária");
  const n = fitted.userData.natural;
  assert.ok(Math.abs(n.y - 0.4) < 1e-6, "o mais fino vira a altura: " + JSON.stringify(n));
  assert.ok(Math.abs(n.x - 1) < 1e-6 && Math.abs(n.z - 0.9) < 1e-6, "o mais comprido ao longo de x");
});

test("encaixe sem deformar: mesma proporção nos três eixos, dentro do recorte", () => {
  const box = { w: 0.26, h: 0.075, d: 0.2 };
  const n = { x: 1, y: 0.38, z: 0.9 };
  const [sx, sy, sz] = fitScale(n, box);
  const ratios = [sx / n.x, sy / n.y, sz / n.z];
  assert.ok(Math.max(...ratios) / Math.min(...ratios) <= FIT_STRETCH + 1e-9, "no máximo " + FIT_STRETCH + "× mais esticado num eixo: " + ratios);
  assert.ok(FIT_STRETCH > 1 && FIT_STRETCH <= 1.25);
  assert.ok(sx <= box.w + 1e-9 && sy <= box.h + 1e-9 && sz <= box.d + 1e-9);
  assert.ok(Math.abs(sy - box.h) < 1e-9, "o maior que cabe");
  assert.ok(sx > box.w * 0.9 && sz > box.d * 0.9, "enche o recorte: " + [sx, sz]);
  assert.deepEqual(fitScale(null, box), [0.26, 0.075, 0.2], "sem proporção conhecida: ocupa o recorte");
});

test("modelos de código ficam deitados (mais finos na altura)", () => {
  for (const type of Object.keys(TOOL_TYPES)) {
    const n = buildToolMesh(type).userData.natural;
    assert.ok(n, type);
    assert.ok(n.y <= n.x && n.y <= n.z, type + " " + JSON.stringify(n));
    assert.ok(n.x >= n.z, type + " comprido em x");
  }
});

// Torquímetro saía com 17 cm (a cabeça do modelo era larga demais para o recorte de 5 cm).
test("na gaveta cada ferramenta ocupa quase todo o comprimento do recorte", () => {
  for (const [type, t] of Object.entries(TOOL_TYPES)) for (const [size, s] of Object.entries(t.sizes)) {
    const [sx] = fitScale(buildToolMesh(type).userData.natural, s);
    assert.ok(sx >= s.w * 0.85, `${type} ${size}: ${(sx * 100).toFixed(1)} de ${(s.w * 100).toFixed(1)} cm`);
  }
});
