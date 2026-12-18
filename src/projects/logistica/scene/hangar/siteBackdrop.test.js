import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { makeFactory, makeHangar } from "../../domain/factory/factory.js";
import { addBuilding, moveBuilding } from "../../domain/factory/site.js";
import { toLocal } from "../../domain/factory/pose.js";
import { initialLayout } from "../../domain/hangar/layout.js";
import { createSiteBackdrop } from "./siteBackdrop.js";

const twoHangars = () => addBuilding(makeFactory([makeHangar(initialLayout)]), "hangar").factory;
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);

// A casca de cada prédio cai, no referencial do hangar ativo, onde toLocal diz; e o giro relativo bate.
function checkPoses(f, activeId) {
  const scene = new THREE.Scene();
  const site = createSiteBackdrop(scene, f, activeId);
  const active = f.buildings.find((b) => b.id === activeId);
  for (const b of f.buildings) {
    const shell = site.layer.shellOf(b.id);
    const p = shell.getWorldPosition(new THREE.Vector3());
    const want = toLocal(active, b);
    near(p.x, want.x, `${b.id} x`);
    near(p.z, want.z, `${b.id} z`);
    // um ponto local do prédio (canto) também vai para toLocal(active, toWorld(b, canto))
    const q = shell.localToWorld(new THREE.Vector3(5, 0, 2));
    const r = THREE.MathUtils.degToRad(b.rotation || 0);
    const world = { x: b.x + 5 * Math.cos(r) + 2 * Math.sin(r), z: b.z - 5 * Math.sin(r) + 2 * Math.cos(r) };
    const wantQ = toLocal(active, world);
    near(q.x, wantQ.x, `${b.id} canto x`);
    near(q.z, wantQ.z, `${b.id} canto z`);
  }
  assert.equal(site.layer.shellOf(activeId).visible, false, "o ativo fica escondido");
  return { scene, site };
}

test("pose inversa: o hangar ativo fica na origem e os outros onde estão no pátio", () => {
  const f = twoHangars();
  checkPoses(f, "H-01").site.dispose();
  checkPoses(f, "H-02").site.dispose();
  const turned = moveBuilding(f, "H-02", { x: f.buildings[1].x, z: f.buildings[1].z + 150, rotation: 90 });
  assert.ok(turned);
  checkPoses(turned, "H-01").site.dispose();
  const { scene, site } = checkPoses(turned, "H-02");
  // a casca ativa coincide com o hangar na origem (posição 0 e giro 0)
  const own = site.layer.shellOf("H-02");
  const p = own.getWorldPosition(new THREE.Vector3());
  near(p.x, 0, "ativo x");
  near(p.z, 0, "ativo z");
  const dir = new THREE.Vector3(1, 0, 0).transformDirection(own.matrixWorld);
  near(dir.x, 1, "ativo sem giro");
  site.dispose();
  assert.equal(scene.children.length, 0);
});

test("sync reposiciona quando o ativo muda de pose; pick ignora o ativo e respeita o que tapa", () => {
  let f = twoHangars();
  const scene = new THREE.Scene();
  const site = createSiteBackdrop(scene, f, "H-01");
  f = moveBuilding(f, "H-01", { x: f.buildings[0].x, z: f.buildings[0].z - 150, rotation: 180 });
  assert.ok(f);
  site.sync(f);
  const want = toLocal(f.buildings[0], f.buildings[1]);
  const p = site.layer.shellOf("H-02").getWorldPosition(new THREE.Vector3());
  near(p.x, want.x, "x depois do sync");
  near(p.z, want.z, "z depois do sync");
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 50, 0), new THREE.Vector3(0, -1, 0));
  assert.equal(site.pick(ray), null, "o ativo (escondido) não é clicável");
  ray.set(new THREE.Vector3(p.x, 50, p.z), new THREE.Vector3(0, -1, 0));
  assert.equal(site.pick(ray), "H-02");
  const wall = new THREE.Mesh(new THREE.BoxGeometry(400, 1, 400));
  wall.position.y = 30;
  scene.add(wall);
  wall.updateMatrixWorld();
  assert.equal(site.pick(ray, [wall]), null, "parede na frente tapa o clique");
  wall.visible = false;
  assert.equal(site.pick(ray, [wall]), "H-02", "parede escondida (corte) não tapa");
  scene.remove(wall);
  site.dispose();
});

test("pátio em volta do hangar: mesma grama, terreno, prédios e árvores do pátio (recursos e vento)", async () => {
  const texStore = { texture: () => Promise.resolve({ map: new THREE.Texture(), normalMap: null, roughnessMap: null, aoMap: null }), trees: () => Promise.resolve([]) };
  const scene = new THREE.Scene();
  const site = createSiteBackdrop(scene, twoHangars(), "H-01", { assets: texStore });
  await site.layer.ready;
  const grass = site.layer.root.children.find((o) => o.userData.ground);
  assert.match(grass.material.customProgramCacheKey(), /ground:1:1/, "grama texturizada, como no pátio");
  const tree = site.layer.root.children.find((o) => o.isInstancedMesh && o.name === "trees");
  const t0 = tree ? tree.material.customProgramCacheKey() : "";
  assert.match(t0, /tree-wind/, "árvores com vento");
  site.update(new THREE.PerspectiveCamera(), 800, 0.1);
  site.dispose();
});

test("folhas de grama no pátio do hangar seguem o último nível do pátio", () => {
  const f = twoHangars();
  const mem = (level) => ({ getItem: () => JSON.stringify({ level, manual: false }) });
  const blades = (site) => site.root.getObjectByName("grass-blades");
  const camera = new THREE.PerspectiveCamera(45, 1.5, 0.5, 5000);
  camera.position.set(0, 40, 60);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  for (const [level, on] of [["alto", true], ["padrao", false]]) {
    const scene = new THREE.Scene();
    const site = createSiteBackdrop(scene, f, "H-01", { storage: mem(level) });
    site.update(camera, 800, 0.016);
    assert.equal(blades(site).visible, on, level);
    site.dispose();
  }
});
