import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { partSpec } from "../../domain/parts/partSpec.js";
import { buildPart, buildRuler, sizeMm } from "./partGeometry.js";

const close = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);

test("arruela AN960-10: caixa envolvente = diâmetro externo × espessura (em metros)", () => {
  const spec = partSpec("AN960-10");
  const g = buildPart(spec);
  const [x, y, z] = sizeMm(g);
  close(x, spec.dims.od);
  close(z, spec.dims.od);
  close(y, spec.dims.thickness);
});

test("a peça fica centrada na origem", () => {
  const box = new THREE.Box3().setFromObject(buildPart(partSpec("MS21042L3")));
  const c = box.getCenter(new THREE.Vector3());
  close(c.x * 1000, 0); close(c.y * 1000, 0); close(c.z * 1000, 0);
});

test("rebite universal deitado em x: comprimento total = haste + cabeça", () => {
  const spec = partSpec("MS20470AD4-5");
  const [x, y, z] = sizeMm(buildPart(spec));
  close(x, spec.dims.length + spec.dims.headHeight);
  close(Math.max(y, z), spec.dims.head);
});

test("rebite escareado: o comprimento já inclui a cabeça", () => {
  const spec = partSpec("MS20426AD3-4");
  close(sizeMm(buildPart(spec))[0], spec.dims.length);
});

test("parafuso AN deitado: cabeça + comprimento", () => {
  const spec = partSpec("AN4-10A");
  close(sizeMm(buildPart(spec))[0], spec.dims.length + spec.dims.headHeight);
});

test("O-ring, porca, colar, broca e parafuso escareado geram algo do tamanho certo", () => {
  const o = partSpec("NAS1611-010");
  close(sizeMm(buildPart(o))[0], o.dims.id + 2 * o.dims.section);
  const d = partSpec("DR-1/4");
  close(sizeMm(buildPart(d))[0], d.dims.length);
  const h = partSpec("HL70-6");
  close(Math.max(...sizeMm(buildPart(h))), h.dims.height, h.dims.height);
  const s = partSpec("MS24693C274");
  close(sizeMm(buildPart(s))[0], s.dims.length);
});

test("cor do acabamento vai para o material", () => {
  const g = buildPart(partSpec("AN960C10"));
  let color;
  g.traverse((o) => { if (o.isMesh && !color) color = "#" + o.material.color.getHexString(); });
  assert.equal(color, "#c4c8cc");
});

test("régua: comprimento arredondado para cima em 10 mm", () => {
  const r = buildRuler(23);
  assert.equal(r.userData.lengthMm, 30);
});

test("modelo com o maior lado em z (CAD 'Z para cima') também é deitado em x", async () => {
  const { layDown } = await import("./partGeometry.js");
  const inner = new THREE.Group();
  inner.add(new THREE.Mesh(new THREE.BoxGeometry(5, 8, 40)));
  const [x, y, z] = sizeMm(layDown(inner));
  close(x, 40); close(Math.max(y, z), 8); close(Math.min(y, z), 5);
});
