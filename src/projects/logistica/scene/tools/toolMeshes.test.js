import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { TOOL_TYPES } from "../../domain/tools/toolTypes.js";
import { countTriangles } from "../models/loadModel.js";
import { buildToolMesh } from "./toolMeshes.js";

test("ferramentas: modelos de código ocupam a caixa unitária e assentam na base", () => {
  for (const type of Object.keys(TOOL_TYPES)) {
    const box = new THREE.Box3().setFromObject(buildToolMesh(type));
    const size = box.getSize(new THREE.Vector3());
    assert.ok([size.x, size.y, size.z].every((n) => Math.abs(n - 1) < 0.01), type);
    assert.ok(Math.abs(box.min.y) < 0.01, type);
  }
});

test("ferramentas: cada modelo de código fica abaixo de 600 triângulos", () => {
  for (const type of Object.keys(TOOL_TYPES)) assert.ok(countTriangles(buildToolMesh(type)) <= 600, type);
});

test("ferramentas: tipo desconhecido também ocupa a caixa unitária", () => {
  const box = new THREE.Box3().setFromObject(buildToolMesh("futura"));
  const size = box.getSize(new THREE.Vector3());
  assert.ok([size.x, size.y, size.z].every((n) => Math.abs(n - 1) < 0.01));
  assert.ok(Math.abs(box.min.y) < 0.01);
});
