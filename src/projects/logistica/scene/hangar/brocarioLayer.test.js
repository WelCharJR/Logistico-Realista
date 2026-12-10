import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createBrocarioLayer } from "./brocarioLayer.js";
import { emptyBrocario } from "../../domain/tools/brocario.js";
import { setBit } from "../../domain/tools/brocarioEdits.js";

test("camada: entra, move, gira, refaz ao mudar as brocas e sai", () => {
  const scene = new THREE.Scene();
  const stage = { scene };
  const layer = createBrocarioLayer(stage);
  const a = emptyBrocario("BRO-01", "A", 1, 1);
  const b = emptyBrocario("BRO-02", "B", 5, 1);
  layer.sync([a, b]);
  assert.deepEqual([...stage.brocarioMeshes.keys()], ["BRO-01", "BRO-02"]);
  const first = stage.brocarioMeshes.get("BRO-01");
  layer.sync([{ ...a, x: 3, rotation: 90 }, b]);
  assert.equal(stage.brocarioMeshes.get("BRO-01"), first, "mover não recria");
  assert.equal(first.position.x, 3);
  assert.ok(Math.abs(first.rotation.y - Math.PI / 2) < 1e-9);
  const changed = setBit({ brocarios: [a, b] }, "BRO-01", "1", { d: 9, l: 140 }).layout.brocarios[0];
  layer.sync([changed, b]);
  assert.notEqual(stage.brocarioMeshes.get("BRO-01"), first, "as brocas mudaram: refaz");
  assert.equal(first.parent, null, "o modelo antigo sai da cena");
  layer.sync([b]);
  assert.deepEqual([...stage.brocarioMeshes.keys()], ["BRO-02"]);
  const held = stage.brocarioMeshes.get("BRO-02");
  layer.sync([{ ...b, x: 9 }], { skip: "BRO-02" });
  assert.equal(held.position.x, 5, "o que está sendo arrastado fica com o mouse");
  layer.dispose();
  assert.equal(stage.brocarioMeshes.size, 0);
});

test("camada: em cima do pescador, segue o armário (posição, giro e altura) a cada quadro", () => {
  const scene = new THREE.Scene();
  const pe = new THREE.Group();
  pe.position.set(3, 0, 4);
  pe.rotation.y = Math.PI / 2;
  pe.userData.height = 1.2;
  const stage = { scene, pescadorMeshes: new Map([["PE-01", pe]]) };
  const layer = createBrocarioLayer(stage);
  layer.sync([{ ...emptyBrocario("BRO-01", "A", 1, 1), on: "PE-01" }]);
  const g = stage.brocarioMeshes.get("BRO-01");
  layer.follow();
  assert.deepEqual([g.position.x, g.position.y, g.position.z], [3, 1.2, 4]);
  assert.equal(g.rotation.y, Math.PI / 2);
  pe.position.x = 7; // arrastando o armário
  layer.follow();
  assert.equal(g.position.x, 7);
  layer.follow("BRO-01"); // o próprio brocário sendo arrastado: fica com o mouse
  pe.position.x = 9;
  layer.follow("BRO-01");
  assert.equal(g.position.x, 7);
  layer.sync([emptyBrocario("BRO-01", "A", 1, 1)]); // tirou de cima: volta ao chão
  layer.follow();
  assert.deepEqual([g.position.x, g.position.y], [1, 0]);
});
