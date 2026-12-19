import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { BOX } from "../../domain/tools/toolbox.js";
import { COLORS } from "../core/theme.js";
import { CHEST_TILT, DRAWER_TILT, buildToolChest } from "./buildToolChest.js";

const meshesOf = (root) => {
  const list = [];
  root.traverse((o) => o.isMesh && list.push(o));
  return list;
};
const drawerOf = (o) => {
  for (let p = o; p; p = p.parent) if (p.userData?.drawer !== undefined) return p.userData.drawer;
  return -1;
};
const trisOf = (root) => meshesOf(root).reduce((s, m) => s + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
const worldVertices = (root, fn) => {
  root.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  for (const m of meshesOf(root)) {
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) fn(p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld), m);
  }
};
const discs = (chest) => meshesOf(chest.group).filter((m) => m.name === "badge");
const hex = (c) => new THREE.Color(c).getHexString();

// câmera de frente quase ortográfica, caixa girada CHEST_TILT e centrada
function camera(chest) {
  chest.group.rotation.x = CHEST_TILT;
  chest.group.position.set(0, 0, 0);
  chest.group.updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(chest.group).getCenter(new THREE.Vector3());
  chest.group.position.set(-c.x, -c.y, -c.z);
  chest.group.updateMatrixWorld(true);
  const cam = new THREE.PerspectiveCamera(14, 1, 0.1, 50);
  cam.position.set(0, 0, 8);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  return cam;
}
const shoot = (chest, cam, target) => new THREE.Raycaster(cam.position, target.clone().sub(cam.position).normalize()).intersectObject(chest.group, true)[0];

test("com a gaveta aberta o vão BOX está livre de vértices e os raios de dentro batem fora dele", () => {
  const chest = buildToolChest();
  const vao = new THREE.Box3(new THREE.Vector3(-BOX.w / 2, 0.0005, -BOX.d / 2), new THREE.Vector3(BOX.w / 2, BOX.h, BOX.d / 2));
  for (let i = 0; i < 5; i++) {
    chest.setOpen(i, 1);
    chest.group.updateMatrixWorld(true);
    const content = chest.drawers[i].content;
    const inv = content.matrixWorld.clone().invert();
    worldVertices(chest.group, (p, m) => {
      assert.ok(!vao.containsPoint(p.clone().applyMatrix4(inv)), `vértice de ${m.name || "mesh"} dentro do vão da gaveta ${i}`);
    });
    for (const y of [0.012, 0.026]) {
      for (const [ox, oz] of [[0, 0], [0.2, 0.1], [-0.2, -0.1]]) {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const o = new THREE.Vector3(ox, y, oz).applyMatrix4(content.matrixWorld);
          const d = new THREE.Vector3(dx, 0, dz).transformDirection(content.matrixWorld);
          const hit = new THREE.Raycaster(o, d).intersectObject(chest.group, true)[0];
          assert.ok(hit && !vao.containsPoint(hit.point.clone().applyMatrix4(inv)), `parede dentro do vão (gaveta ${i})`);
        }
      }
    }
    chest.setOpen(i, 0);
  }
  chest.dispose();
});

test("content é filho da gaveta, vazio; front leva o índice e os filhos chegam a ele", () => {
  const chest = buildToolChest();
  chest.drawers.forEach(({ content, front }, i) => {
    assert.equal(content.children.length, 0);
    assert.equal(front.userData.drawer, i);
    for (const m of meshesOf(front)) assert.equal(drawerOf(m), i);
  });
  chest.dispose();
});

test("de uma câmera de frente (fov 14, 8 m) a gaveta aberta não tapa nenhuma outra frente nem as 15 chapinhas", () => {
  const chest = buildToolChest();
  for (let i = 0; i < 5; i++) {
    chest.setOpen(i, 1);
    const cam = camera(chest);
    chest.drawers.forEach(({ front }, j) => {
      if (j === i) return;
      const hit = shoot(chest, cam, new THREE.Box3().setFromObject(front).getCenter(new THREE.Vector3()));
      assert.equal(drawerOf(hit?.object), j, `com a gaveta ${i} aberta, a frente ${j} está tapada`);
    });
    const places = discs(chest);
    assert.equal(places.length, 15);
    for (const d of places) {
      const target = d.getWorldPosition(new THREE.Vector3());
      const hit = shoot(chest, cam, target);
      assert.ok(hit && hit.distance > cam.position.distanceTo(target) - 0.02, `chapinha ${d.userData.place} tapada com a gaveta ${i} aberta`);
    }
    chest.setOpen(i, 0);
  }
  chest.dispose();
});

test("tudo fechado: nenhum vértice de gaveta fica mais de 2 cm à frente da frente fechada", () => {
  const chest = buildToolChest();
  chest.drawers.forEach(({ front }) => {
    const drawer = front.parent;
    let frontZ = -Infinity;
    const plate = front.getObjectByName("plate");
    worldVertices(plate, (p) => (frontZ = Math.max(frontZ, p.z)));
    worldVertices(drawer, (p) => assert.ok(p.z <= frontZ + 0.02, "gaveta fechada sai do corpo"));
  });
  chest.dispose();
});

test("setBadges: 6 de metal, 2 amarelas, 7 só com o gancho; sobra vira livre e excesso é cortado", () => {
  const chest = buildToolChest();
  const count = () => {
    const r = { free: 0, draft: 0, mine: 0 };
    for (const d of discs(chest)) {
      if (!d.visible) r.mine++;
      else if (hex(d.material.color) === hex(COLORS.yellow)) r.draft++;
      else r.free++;
    }
    return r;
  };
  chest.setBadges({ free: 6, drafts: 2, mine: 7 });
  assert.deepEqual(count(), { free: 6, draft: 2, mine: 7 });
  chest.setBadges({ free: 1, drafts: 0, mine: 0 });
  assert.deepEqual(count(), { free: 15, draft: 0, mine: 0 });
  chest.setBadges({ free: 10, drafts: 10, mine: 10 });
  assert.deepEqual(count(), { free: 10, draft: 5, mine: 0 });
  assert.equal(meshesOf(chest.group).filter((m) => m.name === "hook").length, 15);
  chest.dispose();
});

test("setCounts troca o número sem criar geometria; 0 mostra o traço", () => {
  const chest = buildToolChest();
  const before = meshesOf(chest.group).length;
  chest.setCounts([3, 0, 12, 1, 0]);
  chest.setCounts([0, 0, 0, 0, 0]);
  assert.equal(meshesOf(chest.group).length, before);
  chest.dispose();
});

test("drawers: 6 dá 6 frentes, corpo mais alto e size.tall maior", () => {
  const a = buildToolChest();
  const b = buildToolChest({ drawers: 6 });
  assert.equal(b.drawers.length, 6);
  const height = (c) => new THREE.Box3().setFromObject(c.group).getSize(new THREE.Vector3()).y;
  assert.ok(height(b) > height(a) + 0.05);
  assert.ok(b.size.tall > a.size.tall + 0.05);
  a.dispose();
  b.dispose();
});

test("até 14000 triângulos", () => {
  for (const drawers of [5, 6]) {
    const chest = buildToolChest({ drawers });
    assert.ok(trisOf(chest.group) <= 14000, `triângulos: ${trisOf(chest.group)}`);
    chest.dispose();
  }
});

test("dispose libera toda geometria, material e textura", () => {
  const chest = buildToolChest();
  chest.setCounts([1, 2, 3, 4, 5]);
  const all = new Set();
  for (const m of meshesOf(chest.group)) {
    all.add(m.geometry);
    for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
      all.add(x);
      if (x.map) all.add(x.map);
    }
  }
  const done = new Set();
  for (const o of all) o.addEventListener("dispose", () => done.add(o));
  chest.dispose();
  assert.equal(done.size, all.size);
});

test("size confere com a projeção de frente e tall/w <= 1,45", () => {
  const chest = buildToolChest();
  chest.group.rotation.x = CHEST_TILT;
  chest.setOpen(3, 1);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  worldVertices(chest.group, (p) => {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  });
  assert.ok(Math.abs(chest.size.w - (maxX - minX)) < 0.005, `w ${chest.size.w} x ${maxX - minX}`);
  assert.ok(Math.abs(chest.size.tall - (maxY - minY)) < 0.005, `tall ${chest.size.tall} x ${maxY - minY}`);
  assert.ok(Math.abs(chest.size.low + minY) < 0.005, `low ${chest.size.low} x ${-minY}`);
  assert.ok(chest.size.tall / chest.size.w <= 1.45, `tall/w ${chest.size.tall / chest.size.w}`);
  chest.dispose();
});

test("setOpen é contínuo: passos de 0,02 nunca movem o content mais de 6 cm; até 0,4 só desliza", () => {
  const chest = buildToolChest();
  chest.group.updateMatrixWorld(true);
  chest.drawers.forEach(({ content, front }, i) => {
    const at = (t) => {
      chest.setOpen(i, t);
      chest.group.updateMatrixWorld(true);
      return content.getWorldPosition(new THREE.Vector3());
    };
    const closed = at(0);
    let prev = closed;
    for (let k = 1; k <= 50; k++) {
      const p = at(k * 0.02);
      assert.ok(p.distanceTo(prev) <= 0.06, `salto de ${p.distanceTo(prev)} m na gaveta ${i}, t=${k * 0.02}`);
      if (k * 0.02 <= 0.4 + 1e-9) {
        assert.ok(Math.abs(p.y - closed.y) < 1e-9 && Math.abs(front.parent.rotation.x) < 1e-9, "antes de 0,4 só desliza");
        assert.ok(p.z >= prev.z - 1e-9);
      }
      prev = p;
    }
    assert.ok(Math.abs(front.parent.rotation.x - DRAWER_TILT) < 1e-9);
    chest.setOpen(i, 0);
  });
  chest.dispose();
});
