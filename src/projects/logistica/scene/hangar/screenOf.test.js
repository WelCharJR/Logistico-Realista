import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createScreenOf } from "./screenOf.js";

test("sala: as bolhas e o mover seguem a malha da sala", () => {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
  camera.position.set(0, 30, 40);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const room = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 4));
  room.position.set(5, 1.5, -20);
  room.updateMatrixWorld();
  const stage = { camera, renderer: { domElement: { clientWidth: 400, clientHeight: 800 } }, kanbanMeshes: new Map(), cabinetMeshes: new Map(), roomMeshes: new Map([["SL-01", room]]) };
  const at = createScreenOf(stage, { current: { areas: [], paths: [] } })("SL-01");
  assert.ok(at, "sem ponto na tela para a sala");
  assert.equal(at.visible, true);
  assert.ok(at.x > 200, "a sala está à direita do centro");
});
