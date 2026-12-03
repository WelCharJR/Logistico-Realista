import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { LOOK, applyLook } from "./look.js";

test("visual: pátio e hangar usam o mesmo tom (AgX) e a mesma exposição", () => {
  const r = {};
  applyLook(r);
  assert.equal(r.toneMapping, THREE.AgXToneMapping);
  assert.equal(r.toneMappingExposure, LOOK.exposure);
  assert.equal(LOOK.exposure, 1.0);
});
