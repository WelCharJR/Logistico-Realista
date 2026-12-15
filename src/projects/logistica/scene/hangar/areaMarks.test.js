import test from "node:test";
import assert from "node:assert/strict";
import { buildAreaMarks } from "./areaMarks.js";

test("um anel no chão para cada item da área", () => {
  const marks = buildAreaMarks([{ x: 1, z: 2 }, { x: 5, z: 5 }, { x: -3, z: 0 }], "#1fa37a");
  assert.equal(marks.group.children.length, 3);
  const [first] = marks.group.children;
  assert.equal(first.position.x, 1);
  assert.equal(first.position.z, 2);
  assert.ok(first.position.y > 0 && first.position.y < 0.1);
  assert.equal(first.material.depthWrite, false);
  marks.dispose();
});

test("área sem itens: grupo vazio", () => {
  const marks = buildAreaMarks([], "#3d6bff");
  assert.equal(marks.group.children.length, 0);
  marks.dispose();
});
