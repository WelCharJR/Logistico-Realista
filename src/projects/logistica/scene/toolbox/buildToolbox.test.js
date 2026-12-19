import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { BOX } from "../../domain/tools/toolbox.js";
import { buildToolbox } from "./buildToolbox.js";

const meshesOf = (root) => {
  const list = [];
  root.traverse((o) => o.isMesh && list.push(o));
  return list;
};
const under = (o, parent) => {
  for (let p = o; p; p = p.parent) if (p === parent) return true;
  return false;
};
const vaoBox = (box, grow = 0.001) => {
  const c = box.content.getWorldPosition(new THREE.Vector3());
  return new THREE.Box3(new THREE.Vector3(c.x - BOX.w / 2 - grow, c.y + 0.0005, c.z - BOX.d / 2 - grow), new THREE.Vector3(c.x + BOX.w / 2 + grow, c.y + BOX.h, c.z + BOX.d / 2 + grow));
};
// pontos de cima: centro e perto dos 4 cantos do vão
const spots = [[0, 0], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => [sx * (BOX.w / 2 - 0.01), sz * (BOX.d / 2 - 0.01)])];
const down = (box, x, z) => {
  box.group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0));
  return ray.intersectObject(box.group, true)[0];
};

test("a bandeja BOX cabe no vão: nenhum mesh do corpo invade o volume", () => {
  const box = buildToolbox();
  box.setLid(1);
  box.group.updateMatrixWorld(true);
  const vao = vaoBox(box);
  const body = meshesOf(box.group).filter((m) => !under(m, box.content) && m.geometry.attributes.position);
  const lid = box.group.getObjectByName("lid");
  const p = new THREE.Vector3();
  for (const m of body.filter((m) => !under(m, lid))) {
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      assert.ok(!vao.containsPoint(p), `vértice de ${m.name || "mesh"} dentro do vão`);
    }
  }
  // raios de dentro para as 4 paredes: o primeiro acerto fica fora do volume
  const c = vao.getCenter(new THREE.Vector3());
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const y of [0.03, 0.08]) {
    for (const [ox, oz] of [[0, 0], [0.25, 0.1], [-0.25, -0.1]]) {
      for (const [dx, dz] of dirs) {
        const ray = new THREE.Raycaster(new THREE.Vector3(c.x + ox, y, c.z + oz), new THREE.Vector3(dx, 0, dz));
        const hit = ray.intersectObjects(body.filter((m) => !under(m, lid)), false)[0];
        assert.ok(hit && !vao.containsPoint(hit.point), "parede dentro do vão");
      }
    }
  }
});

test("content é filho de group, vazio, no topo do fundo", () => {
  const box = buildToolbox();
  assert.equal(box.content.parent, box.group);
  assert.equal(box.content.children.length, 0);
  assert.ok(box.content.position.y > 0 && box.content.position.y < 0.03);
});

test("tampa fechada cobre o vão todo", () => {
  const box = buildToolbox();
  box.setLid(0);
  const lid = box.group.getObjectByName("lid");
  for (const [x, z] of spots) {
    const hit = down(box, x, z);
    assert.ok(hit && under(hit.object, lid), `ponto ${x},${z} deveria bater na tampa`);
  }
});

test("tampa aberta deixa o vão livre até o fundo", () => {
  const box = buildToolbox();
  box.setLid(1);
  const lid = box.group.getObjectByName("lid");
  const floorY = box.content.getWorldPosition(new THREE.Vector3()).y;
  for (const [x, z] of spots) {
    const hit = down(box, x, z);
    assert.ok(hit && !under(hit.object, lid), "não pode bater na tampa");
    assert.ok(Math.abs(hit.point.y - floorY) < 0.001, "deve chegar ao fundo");
  }
});

test("menos de 8000 triângulos", () => {
  const box = buildToolbox();
  let tris = 0;
  for (const m of meshesOf(box.group)) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
  assert.ok(tris < 8000, `triângulos: ${tris}`);
});

test("dispose libera toda geometria e material", () => {
  const box = buildToolbox();
  const geos = new Set();
  const mats = new Set();
  for (const m of meshesOf(box.group)) {
    geos.add(m.geometry);
    (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => mats.add(x));
  }
  const done = new Set();
  for (const o of [...geos, ...mats]) o.addEventListener("dispose", () => done.add(o));
  box.dispose();
  assert.equal(done.size, geos.size + mats.size);
});
