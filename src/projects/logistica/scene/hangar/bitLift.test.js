import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createBitLift, LIFT } from "./bitLift.js";
import { buildBrocario } from "./buildBrocario.js";
import { emptyBrocario, holeSpot } from "../../domain/tools/brocario.js";

function setup() {
  const g = buildBrocario(emptyBrocario("BRO-01", "x"));
  g.updateMatrixWorld(true);
  const stage = { brocarioMeshes: new Map([["BRO-01", g]]), reducedMotion: false };
  return { g, stage, lift: createBitLift(stage) };
}
const run = (lift, s) => {
  for (let t = 0; t < s; t += 1 / 60) lift.update(1 / 60);
};

test("furo escolhido: a broca sobe LIFT e volta ao soltar; as outras ficam", () => {
  const { g, lift } = setup();
  const bit = g.userData.bits.get("4");
  const y0 = bit.position.y;
  lift.select("BRO-01", "4");
  run(lift, 0.5);
  assert.ok(Math.abs(bit.position.y - y0 - LIFT) < 1e-9);
  assert.equal(g.userData.bits.get("5").position.y, y0);
  lift.select(null, null);
  run(lift, 0.5);
  assert.ok(Math.abs(bit.position.y - y0) < 1e-9);
});

test("hover: raio de cima no furo ou passando pelo eixo da broca", () => {
  const { g, lift } = setup();
  const s = holeSpot("9");
  const ray = new THREE.Raycaster(new THREE.Vector3(s.x, 1, s.z + 0.0001), new THREE.Vector3(0, -1, 0));
  lift.hover(ray);
  run(lift, 0.5);
  assert.ok(g.userData.bits.get("9").position.y > g.userData.bits.get("8").position.y);
  // de lado, na altura do meio da broca 2 (fileira da frente)
  const s2 = holeSpot("2");
  const side = new THREE.Raycaster(new THREE.Vector3(s2.x, 0.06, 1), new THREE.Vector3(0, 0, -1));
  lift.hover(side);
  run(lift, 0.5);
  assert.ok(g.userData.bits.get("2").position.y > g.userData.bits.get("3").position.y);
  assert.equal(g.userData.bits.get("9").userData.liftK, 0); // a de antes assentou
  lift.hover(new THREE.Raycaster(new THREE.Vector3(5, 1, 5), new THREE.Vector3(0, -1, 0)));
  run(lift, 0.5);
  assert.equal(g.userData.bits.get("2").userData.liftK, 0);
});

test("mouse sai da tela: a broca assenta, mesmo com hover chamado de novo com o raio antigo", () => {
  const g = buildBrocario(emptyBrocario("BRO-01", "x"));
  g.updateMatrixWorld(true);
  const el = new EventTarget();
  const lift = createBitLift({ brocarioMeshes: new Map([["BRO-01", g]]), reducedMotion: true, renderer: { domElement: el } });
  const s = holeSpot("9");
  const ray = new THREE.Raycaster(new THREE.Vector3(s.x, 1, s.z + 0.0001), new THREE.Vector3(0, -1, 0));
  lift.hover(ray);
  lift.update(1 / 60);
  assert.equal(g.userData.bits.get("9").userData.liftK, 1);
  el.dispatchEvent(new Event("pointerleave"));
  lift.hover(ray); // a entrada ainda chama hover ao sair
  lift.update(1 / 60);
  assert.equal(g.userData.bits.get("9").userData.liftK, 0);
  el.dispatchEvent(new Event("pointermove"));
  lift.hover(ray);
  lift.update(1 / 60);
  assert.equal(g.userData.bits.get("9").userData.liftK, 1);
  lift.dispose();
});
