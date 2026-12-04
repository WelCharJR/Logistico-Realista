import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createCabinetLayer } from "./cabinetLayer.js";
import { emptyCabinet } from "../../domain/tools/cabinet.js";

test("camada: entra, move, gira, pinta e sai sem refazer o que não mudou", () => {
  const scene = new THREE.Scene();
  const meshes = new Map();
  const layer = createCabinetLayer({ scene, cabinetMeshes: meshes });
  const a = emptyCabinet("G-01", "A", 1, 1);
  const b = emptyCabinet("G-02", "B", 5, 1);
  layer.sync([a, b]);
  assert.deepEqual([...meshes.keys()], ["G-01", "G-02"]);
  const first = meshes.get("G-01");
  layer.sync([{ ...a, x: 3, rotation: 90 }, b]);
  assert.equal(meshes.get("G-01"), first, "mover não recria");
  assert.equal(first.position.x, 3);
  assert.ok(Math.abs(first.rotation.y - Math.PI / 2) < 1e-9);
  layer.sync([b], { skip: null });
  assert.deepEqual([...meshes.keys()], ["G-02"]);
  assert.equal(first.parent, null, "o que saiu deixa a cena");
  const held = meshes.get("G-02");
  layer.sync([{ ...b, x: 9 }], { skip: "G-02" });
  assert.equal(held.position.x, 5, "o que está sendo arrastado fica com o mouse");
  layer.dispose();
  assert.equal(meshes.size, 0);
});
