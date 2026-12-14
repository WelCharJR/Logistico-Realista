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

test("degraus: com 4 fileiras o raio de cima acha o furo de cada fileira", () => {
  const g = buildBrocario({ ...emptyBrocario("BRO-01", "x"), rows: 4, bits: Array.from({ length: 24 }, (_, i) => ({ id: String(i + 1), d: 4, l: 75, s: null, t: "jobber" })) });
  g.updateMatrixWorld(true);
  const lift = createBitLift({ brocarioMeshes: new Map([["BRO-01", g]]), reducedMotion: true });
  for (const id of ["2", "9", "16", "23"]) {
    const s = holeSpot(id, 6, 4);
    lift.hover(new THREE.Raycaster(new THREE.Vector3(s.x + 0.012, 1, s.z + 0.015), new THREE.Vector3(0, -1, 0)));
    lift.update(1 / 60);
    assert.equal(g.userData.bits.get(id).userData.liftK, 1, id);
    lift.hover(new THREE.Raycaster(new THREE.Vector3(5, 1, 5), new THREE.Vector3(0, -1, 0)));
    lift.update(1 / 60);
  }
});

test("oclusão: uma estante na frente tapa a broca; câmera andando com o mouse parado refaz o hover", () => {
  const g = buildBrocario(emptyBrocario("BRO-01", "x"));
  g.updateMatrixWorld(true);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.02), new THREE.MeshBasicMaterial());
  wall.position.set(0, 0.5, 0.5);
  wall.updateMatrixWorld(true);
  const el = new EventTarget();
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  const stage = { brocarioMeshes: new Map([["BRO-01", g]]), kanbanMeshes: new Map(), reducedMotion: true, renderer: { domElement: el }, camera };
  const lift = createBitLift(stage);
  const s = holeSpot("2");
  const side = new THREE.Raycaster(new THREE.Vector3(s.x, 0.06, 1), new THREE.Vector3(0, 0, -1));
  lift.hover(side);
  lift.update(1 / 60);
  assert.equal(g.userData.bits.get("2").userData.liftK, 1);
  stage.kanbanMeshes.set("K-01", wall);
  lift.hover(side);
  lift.update(1 / 60);
  assert.equal(g.userData.bits.get("2").userData.liftK, 0); // tapada pela estante
  stage.kanbanMeshes.clear();
  // mouse no meio da tela, câmera longe; depois ela voa para cima do furo 9 e o mouse nem mexe
  const move = new Event("pointermove");
  Object.assign(move, { clientX: 50, clientY: 50 });
  el.dispatchEvent(move);
  camera.position.set(5, 5, 5);
  camera.lookAt(5, 0, 5);
  camera.updateMatrixWorld(true);
  lift.hover(new THREE.Raycaster(new THREE.Vector3(5, 1, 5), new THREE.Vector3(0, -1, 0)));
  const s9 = holeSpot("9");
  camera.position.set(s9.x, 1, s9.z + 0.0001);
  camera.lookAt(s9.x, 0, s9.z + 0.0001);
  camera.updateMatrixWorld(true);
  lift.update(1 / 60);
  assert.equal(g.userData.bits.get("9").userData.liftK, 1);
  lift.dispose();
});

test("furo escolhido: marca azul (anel e pino) no furo, até com ele vazio; some ao soltar", () => {
  const { g, lift } = setup();
  const mark = () => g.children.find((c) => c.userData.pin);
  lift.select("BRO-01", "4");
  run(lift, 0.5);
  const s = holeSpot("4");
  assert.ok(mark().visible);
  assert.ok(Math.abs(mark().position.x - s.x) < 1e-9 && Math.abs(mark().position.z - s.z) < 1e-9);
  const bit = g.userData.bits.get("4");
  assert.ok(mark().position.y + mark().userData.pin.position.y > bit.position.y + bit.userData.height); // pino acima da ponta
  g.userData.bits.delete("12"); // furo vazio: só o anel e o pino, sem broca
  lift.select("BRO-01", "12");
  lift.update(1 / 60);
  assert.ok(Math.abs(mark().position.x - holeSpot("12").x) < 1e-9);
  lift.select(null, null);
  assert.equal(mark().visible, false);
});
