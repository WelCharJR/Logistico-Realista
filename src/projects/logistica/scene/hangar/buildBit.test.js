import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { bitShape } from "../../domain/tools/bitTypes.js";
import { buildBit, disposeBitCache } from "./buildBit.js";

const box = (g) => {
  g.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(g);
};
const meshes = (g) => {
  const out = [];
  g.traverse((o) => o.isMesh && out.push(o));
  return out;
};
const tris = (g) => meshes(g).reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);

test("altura total = min(comprimento, maxHeight)", () => {
  const casos = [
    [{ d: 6, l: 93, t: "jobber" }, 0.2],
    [{ d: 3, l: 61, t: "jobber" }, 0.05],
    [{ d: 3.26, l: 305, t: "ext12" }, 0.175],
    [{ d: 4, l: 56, t: "center" }, 0.2],
    [{ d: 4, l: 45, t: "countersink" }, 0.2],
    [{ d: 6, l: 93, t: "reamer" }, 0.2],
    [{ d: 4.8, l: 86, t: "reamer" }, 0.05],
  ];
  for (const [bit, maxHeight] of casos) {
    const s = bitShape(bit);
    const h = box(buildBit(s, { maxHeight }));
    assert.ok(Math.abs(h.max.y - h.min.y - Math.min(s.length, maxHeight)) < 0.0005, `${bit.t} ${h.max.y}`);
    assert.ok(Math.abs(h.min.y) < 1e-6);
  }
});

test("extensão encurta só a haste: canaleta segue com 41 mm", () => {
  const s = bitShape({ d: 3.26, l: 305, t: "ext12" });
  const group = buildBit(s, { maxHeight: 0.175 });
  const tipH = s.radius / Math.tan((s.point / 2) * (Math.PI / 180));
  const yCut = 0.175 - 0.041 - tipH - 0.001;
  let maxR = 0;
  let below = 0;
  for (const m of meshes(group)) {
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getZ(i));
      if (p.getY(i) > yCut) maxR = Math.max(maxR, r);
      else below = Math.max(below, r);
    }
  }
  assert.ok(Math.abs(maxR - s.radius) < s.radius * 0.05, `raio ${maxR}`);
  assert.ok(below <= s.radius * 1.001);
});

test("raio máximo: twist ≈ radius, escareador ≈ body/2", () => {
  const s = bitShape({ d: 6, l: 93, t: "jobber" });
  const b = box(buildBit(s, { maxHeight: 0.2 }));
  assert.ok(Math.abs(b.max.x - s.radius) < s.radius * 0.05);
  assert.ok(Math.abs(b.max.z - s.radius) < s.radius * 0.05);
  const c = bitShape({ d: 4, l: 45, t: "countersink" });
  const cb = box(buildBit(c, { maxHeight: 0.2 }));
  assert.ok(Math.abs(cb.max.x - c.body / 2) < (c.body / 2) * 0.05);
  assert.ok(Math.abs(cb.max.z - c.body / 2) < (c.body / 2) * 0.05);
});

test("brocas iguais reusam a geometria; flags do grupo e das malhas", () => {
  const s = bitShape({ d: 5, l: 86, t: "jobber" });
  const a = buildBit(s, { maxHeight: 0.2 });
  const b = buildBit(s, { maxHeight: 0.2 });
  assert.equal(a.userData.bit, true);
  assert.equal(meshes(a)[1].geometry, meshes(b)[1].geometry);
  for (const m of meshes(a)) {
    assert.equal(m.castShadow, false);
    assert.equal(m.raycast(), undefined);
  }
});

test("acabamentos gold e oxide têm cores diferentes", () => {
  const base = bitShape({ d: 5, l: 86, t: "tin" });
  const gold = meshes(buildBit(base, { maxHeight: 0.2 }))[0].material.color.getHex();
  const oxide = meshes(buildBit({ ...base, finish: "oxide" }, { maxHeight: 0.2 }))[0].material.color.getHex();
  assert.notEqual(gold, oxide);
});

test("seção da broca helicoidal não é redonda", () => {
  const s = bitShape({ d: 6, l: 93, t: "jobber" });
  const g = buildBit(s, { maxHeight: 0.2 });
  const yMid = 0.093 - s.flute / 2 - 0.004; // meio da canaleta (haste ~ 93-57-tip)
  const p = meshes(g)[1].geometry.attributes.position;
  const ys = [...Array(p.count).keys()].map((i) => p.getY(i));
  const near = ys.reduce((best, y) => (Math.abs(y - yMid) < Math.abs(best - yMid) ? y : best), ys[0]);
  let min = Infinity;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - near) < 1e-9) min = Math.min(min, Math.hypot(p.getX(i), p.getZ(i)));
  assert.ok(min < s.radius * 0.6, `mínimo ${min}`);
});

test("alargador: 6 canaletas retas, núcleo 0,6 × raio e ponta plana com chanfro", () => {
  const s = bitShape({ d: 6, l: 93, t: "reamer" });
  const g = buildBit(s, { maxHeight: 0.2 });
  const p = meshes(g)[1].geometry.attributes.position;
  const mid = 0.093 - s.flute / 2;
  let lands = 0;
  let min = Infinity;
  let topR = 0;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i));
    if (Math.abs(p.getY(i) - 0.093) < 1e-6) topR = Math.max(topR, r);
    if (p.getY(i) > mid || r === 0) continue; // anel de baixo da canaleta (reto: igual em toda a altura), sem o centro da tampa
    min = Math.min(min, r);
    if (r > s.radius * 0.999) lands++;
  }
  assert.ok(Math.abs(min - s.radius * 0.6) < s.radius * 0.02, `núcleo ${min}`);
  assert.ok(lands >= 6, `lands ${lands}`);
  assert.ok(Math.abs(topR - (s.radius - 0.0005)) < 1e-6, `ponta ${topR}`); // chanfro 0,5 × 45°
  assert.ok(tris(g) < 2500);
});

test("normais apontam para fora (face da frente visível)", () => {
  for (const t of ["jobber", "reamer", "center", "countersink"]) {
    const s = bitShape({ d: 6, l: 93, t });
    for (const m of meshes(buildBit(s, { maxHeight: 0.2 }))) {
      const p = m.geometry.attributes.position;
      const n = m.geometry.attributes.normal;
      let out = 0;
      let all = 0;
      for (let i = 0; i < p.count; i++) {
        if (Math.hypot(p.getX(i), p.getZ(i)) < s.radius * 0.3) continue;
        all++;
        if (n.getX(i) * p.getX(i) + n.getZ(i) * p.getZ(i) > -1e-9) out++; // tampas planas: normal em Y, conta como fora
      }
      if (all) assert.ok(out / all > 0.9, `${t}: ${out}/${all}`); // ranhura do escareador: caixa pequena, fora da conta
    }
  }
});

test("alargador curto e grande (quebrado): pescoço não passa do corte", () => {
  const s = bitShape({ d: 13, l: 25, t: "reamer" });
  const [body, cut] = meshes(buildBit(s, { maxHeight: 0.01 })).map((m) => box(m));
  assert.ok(body.max.y <= cut.min.y + 1e-6, `${body.max.y} > ${cut.min.y}`);
});

test("orçamento de triângulos e dispose", () => {
  const worst = tris(buildBit(bitShape({ d: 1, l: 56, t: "long" }), { maxHeight: 0.2 }));
  assert.ok(worst < 2500, `triângulos ${worst}`); // 20 furos × várias caixas: leve
  disposeBitCache();
  const again = buildBit(bitShape({ d: 6, l: 93, t: "jobber" }), { maxHeight: 0.2 });
  assert.equal(again.children.length, 2);
});
