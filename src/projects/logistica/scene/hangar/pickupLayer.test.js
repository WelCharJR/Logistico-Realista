import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createPickupLayer, pickupStacks } from "./pickupLayer.js";
import { createPescadorLayer, } from "./pescadorLayer.js";
import { emptyPescador } from "../../domain/pescador/pescador.js";

const sq = (x, z) => [{ x: x - 1, z: z - 1 }, { x: x + 1, z: z - 1 }, { x: x + 1, z: z + 1 }, { x: x - 1, z: z + 1 }];
const areas = [{ id: "A-1", type: "pickup", points: sq(10, 0) }, { id: "A-2", type: "pickup", points: sq(-10, 0) }, { id: "A-3", type: "generic", points: sq(0, 0) }];
const pes = [{ id: "PE-01", x: 8, z: 0 }, { id: "PE-02", x: -7, z: 1 }];

test("caixas no ponto: cada pescador vai para o ponto de recolha mais perto; recolhidas não", () => {
  const away = new Map([["PE-01:1", "aberto"], ["PE-01:2", "aberto"], ["PE-02:3", "aberto"], ["PE-02:4", "recolhido"]]);
  const st = pickupStacks(areas, pes, away);
  assert.deepEqual(st.map((s) => [s.areaId, s.x, s.z, s.boxes.length]), [["A-1", 10, 0, 2], ["A-2", -10, 0, 1]]);
});

test("sem ponto de recolha, nada", () => {
  assert.deepEqual(pickupStacks([areas[2]], pes, new Map([["PE-01:1", "aberto"]])), []);
});

test("pilha com N caixas no centro do ponto, refeita a cada sync", () => {
  const stage = { scene: new THREE.Scene() };
  const layer = createPickupLayer(stage);
  layer.sync(areas, pes, new Map([["PE-01:1", "aberto"], ["PE-01:2", "aberto"], ["PE-01:3", "aberto"]]));
  const root = stage.scene.getObjectByName("pickup-stacks");
  const stack = root.children[0];
  assert.equal(stack.children.length, 3);
  assert.deepEqual([stack.position.x, stack.position.z], [10, 0]);
  assert.ok(stack.children[2].position.y > stack.children[0].position.y);
  layer.sync(areas, pes, new Map());
  assert.equal(root.children.length, 0);
  layer.dispose();
  assert.equal(stage.scene.getObjectByName("pickup-stacks"), undefined);
});

test("caixa fora do pescador fica translúcida e volta ao normal", () => {
  const stage = { scene: new THREE.Scene(), pescadorMeshes: new Map() };
  const layer = createPescadorLayer(stage);
  const p = { ...emptyPescador("PE-01", "P"), x: 0, z: 0 };
  layer.sync([p]);
  const tray = (id) => stage.pescadorMeshes.get("PE-01").children.find((c) => c.userData.drawerId === id);
  const meshOf = (id) => tray(id).children.find((c) => c.isMesh);
  layer.setAway(new Map([["PE-01:2", "aberto"]]));
  assert.equal(meshOf("2").material.transparent, true);
  assert.ok(meshOf("2").material.opacity < 0.5);
  assert.notEqual(meshOf("1").material.transparent, true);
  layer.setAway(new Map());
  assert.notEqual(meshOf("2").material.transparent, true);
});
