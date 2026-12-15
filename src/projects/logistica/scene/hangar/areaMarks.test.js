import test from "node:test";
import assert from "node:assert/strict";
import { buildAreaMarks } from "./areaMarks.js";

test("uma moldura no chão para cada item da área, do tamanho dele", () => {
  const items = [{ x: 1, z: 2, halfX: 2.8, halfZ: 0.85, rotation: 90 }, { x: 5, z: 5, halfX: 0.5, halfZ: 0.5 }, { x: -3, z: 0 }];
  const marks = buildAreaMarks(items, "#1fa37a");
  assert.equal(marks.group.children.length, 3);
  const [first] = marks.group.children;
  assert.equal(first.position.x, 1);
  assert.equal(first.position.z, 2);
  assert.ok(first.position.y > 0 && first.position.y < 0.1);
  assert.equal(first.material.depthWrite, false);
  assert.equal(first.rotation.y, Math.PI / 2);
  first.geometry.computeBoundingBox();
  const b = first.geometry.boundingBox; // estante de 5,6 m: a moldura passa por fora dela
  assert.ok(b.max.x > 2.8 && b.max.z > 0.85 && b.max.x < 3.6);
  marks.dispose();
});

test("área sem itens: grupo vazio", () => {
  const marks = buildAreaMarks([], "#3d6bff");
  assert.equal(marks.group.children.length, 0);
  marks.dispose();
});
