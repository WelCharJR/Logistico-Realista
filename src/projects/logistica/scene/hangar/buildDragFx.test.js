import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createDragFx } from "./buildDragFx.js";
import { PLACE } from "../../domain/hangar/placement.js";

const footSize = (scene) => {
  scene.updateMatrixWorld(true);
  const foot = scene.children.at(-1).children[0];
  return new THREE.Box3().setFromObject(foot).getSize(new THREE.Vector3());
};

test("marca no chão do tamanho do que está sendo arrastado", () => {
  const scene = new THREE.Scene();
  const fx = createDragFx(scene);
  fx.show({ x: 0, z: 0 }, 0, null, []);
  assert.ok(Math.abs(footSize(scene).x - (PLACE.rackHalfX * 2 + 0.3)) < 0.01, "kanban");
  fx.show({ x: 0, z: 0 }, 0, null, [], { halfX: 0.55, halfZ: 0.3 });
  const s = footSize(scene);
  assert.ok(Math.abs(s.x - 1.4) < 0.01 && Math.abs(s.z - 0.9) < 0.01, "gaveteiro " + s.toArray());
});
