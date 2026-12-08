import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildHall } from "./buildHall.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 });
const doors = (legacyDoor) => {
  const layer = new THREE.Group();
  buildHall(new THREE.Group(), layer, B, { shell: true, legacyDoor });
  let n = 0;
  layer.traverse((o) => o.name === "person-door" && n++);
  return n;
};

test("porta fixa antiga só com legacyDoor", () => {
  assert.equal(doors(true), 1);
  assert.equal(doors(false), 0);
});
