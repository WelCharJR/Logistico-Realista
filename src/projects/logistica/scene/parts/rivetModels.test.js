import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createRivetLoader, rivetFromTemplates, templateFor } from "./rivetModels.js";

// moldes falsos no formato do contrato (diâmetro do rebite = 1, eixo para cima)
const cyl = (name, r, y0, y1) => {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, 16);
  g.translate(0, (y0 + y1) / 2, 0);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial());
  m.name = name;
  return m;
};
const scene = (...meshes) => {
  const s = new THREE.Group();
  meshes.forEach((m) => s.add(m));
  return s;
};
const zUp = (s) => {
  s.traverse((o) => o.geometry && o.geometry.rotateX(Math.PI / 2)); // y → z (como um CAD "Z para cima")
  return s;
};
const solido = () => scene(cyl("haste", 0.5, 0, 1), cyl("cabeca", 0.5, 0, 1));
const cego = () => scene(cyl("luva", 0.5, 0, 1), cyl("cabeca_universal", 0.5, 0, 1), cyl("pino_cabo", 0.3, 0, 1.8), cyl("pino_ponta", 0.42, -0.7, 0));
const box = (parts) => {
  const g = new THREE.Group();
  parts.forEach((p) => g.add(p));
  return new THREE.Box3().setFromObject(g);
};
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
const mat = new THREE.MeshStandardMaterial();
const solid = { kind: "rivet", head: "universal", dims: { diameter: 4, length: 10, head: 8, headHeight: 2 } };
const blind = { kind: "blindRivet", head: "universal", dims: { diameter: 4, length: 10, head: 8, headHeight: 2 } };

test("sólido universal: haste no diâmetro e comprimento, cabeça em cima com o diâmetro e a altura da norma", () => {
  const parts = rivetFromTemplates(solid, mat, { solido: solido() });
  const b = box(parts);
  near(b.min.y, 0);
  near(b.max.y, 12);
  near(b.max.x - b.min.x, 8, 1e-3);
  const haste = new THREE.Box3().setFromObject(parts.find((p) => p.name === "haste"));
  near(haste.max.x - haste.min.x, 4, 1e-3);
  near(haste.max.y, 10);
});

test("molde com Z para cima também serve (gira para Y)", () => {
  const parts = rivetFromTemplates(solid, mat, { solido: zUp(solido()) });
  const b = box(parts);
  near(b.min.y, 0);
  near(b.max.y, 12);
  const haste = new THREE.Box3().setFromObject(parts.find((p) => p.name === "haste"));
  near(haste.max.x - haste.min.x, 4, 1e-3);
  near(haste.max.z - haste.min.z, 4, 1e-3);
});

test("cego universal: pino sai em cima da cabeça e o bulbo fica embaixo da luva, na escala do diâmetro", () => {
  const parts = rivetFromTemplates(blind, mat, { cego: cego() });
  assert.deepEqual(parts.map((p) => p.name).sort(), ["cabeca", "luva", "pino_cabo", "pino_ponta"]);
  const cabo = new THREE.Box3().setFromObject(parts.find((p) => p.name === "pino_cabo"));
  near(cabo.min.y, 12);
  near(cabo.max.y, 12 + 1.8 * 4, 1e-6);
  const ponta = new THREE.Box3().setFromObject(parts.find((p) => p.name === "pino_ponta"));
  near(ponta.min.y, -0.7 * 4, 1e-6);
  near(ponta.max.x - ponta.min.x, 0.84 * 4, 1e-3);
  assert.notEqual(parts.find((p) => p.name === "pino_cabo").material, mat, "o pino é de aço, não da cor da luva");
});

test("cego escareado: cabeça cônica do código e o pino sai rente ao topo", () => {
  const spec = { ...blind, head: "countersunk", lengthIncludesHead: false };
  const parts = rivetFromTemplates(spec, mat, { cego: cego() });
  const cabo = new THREE.Box3().setFromObject(parts.find((p) => p.name === "pino_cabo"));
  near(cabo.min.y, 12);
  const head = new THREE.Box3().setFromObject(parts.find((p) => p.name === "cabeca"));
  near(head.max.x - head.min.x, 8, 1e-2);
});

test("sem molde (não carregou) ou escareado sólido: null, o app usa o desenho de antes", () => {
  assert.equal(rivetFromTemplates(solid, mat, {}), null);
  assert.equal(rivetFromTemplates({ ...solid, head: "countersunk" }, mat, { solido: solido() }), null);
  assert.equal(rivetFromTemplates(blind, mat, { cego: scene(cyl("luva", 0.5, 0, 1)) }), null, "molde incompleto");
});

test("os GLB de verdade (Sculta) têm as partes e montam um rebite do tamanho certo", async () => {
  const { readFile } = await import("node:fs/promises");
  const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
  const read = async (name) => {
    const buf = await readFile(new URL(`../../../../../public/models/rebites/${name}.glb`, import.meta.url));
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    return (await new GLTFLoader().parseAsync(ab, "")).scene;
  };
  const tpl = { solido: await read("solido"), cego: await read("cego") };
  const s = box(rivetFromTemplates(solid, mat, tpl));
  near(s.min.y, 0, 1e-4);
  near(s.max.y, 12, 1e-4);
  near(s.max.x - s.min.x, 8, 1e-2);
  const parts = rivetFromTemplates(blind, mat, tpl);
  const cabo = new THREE.Box3().setFromObject(parts.find((p) => p.name === "pino_cabo"));
  near(cabo.min.y, 12, 1e-4);
  near(cabo.max.y, 12 + 1.8 * 4, 1e-3);
  const pop = rivetFromTemplates({ ...blind, style: "pop" }, mat, { pop: await read("pop") });
  const pb = box(pop);
  near(pb.max.y, 12 + 7 * 4, 1e-3);
  near(pb.min.y, -0.45 * 4, 1e-3);
  near(pb.max.x - pb.min.x, 8, 1e-2);
});

test("carregar: cada peça espera só o próprio molde; download parado desiste no prazo e tenta de novo depois", async () => {
  const asked = [];
  const loader = createRivetLoader({ load: (url) => (asked.push(url.split("/").pop()), url.endsWith("pop.glb") ? new Promise(() => {}) : Promise.resolve(new THREE.Group())), timeoutMs: 20 });
  assert.equal(templateFor({ kind: "rivet" }), "solido");
  assert.equal(templateFor({ kind: "blindRivet" }), "cego");
  assert.equal(templateFor({ kind: "blindRivet", style: "pop" }), "pop");
  assert.equal(templateFor({ kind: "nut" }), null);
  await loader.load("solido");
  assert.equal(loader.ready("solido"), true);
  assert.deepEqual(asked, ["solido.glb"], "o sólido não baixa os outros moldes");
  await loader.load("pop"); // parado: termina no prazo
  assert.equal(loader.ready("pop"), false);
  assert.equal(loader.ready("solido"), true, "o pop que falhou não atrapalha o sólido");
  await loader.load("pop");
  assert.equal(asked.filter((f) => f === "pop.glb").length, 2, "faltou o molde: a próxima abertura tenta de novo");
  await loader.load("solido");
  assert.equal(asked.filter((f) => f === "solido.glb").length, 1, "já carregado: não baixa de novo");
});

test("pop (cego comercial): usa o molde pop — cabeça domo esticada, mandril liso em cima e a bola embaixo", () => {
  const pop = scene(cyl("luva", 0.5, 0, 1), cyl("cabeca", 0.5, 0, 1), cyl("pino_cabo", 0.3, 0, 7), cyl("pino_ponta", 0.34, -0.45, 0));
  const spec = { ...blind, style: "pop" };
  assert.equal(rivetFromTemplates(spec, mat, { cego: cego() }), null, "sem o molde pop, fica o desenho em código");
  const parts = rivetFromTemplates(spec, mat, { pop });
  const cab = new THREE.Box3().setFromObject(parts.find((p) => p.name === "cabeca"));
  near(cab.min.y, 10);
  near(cab.max.y, 12);
  near(cab.max.x - cab.min.x, 8, 1e-3);
  const cabo = new THREE.Box3().setFromObject(parts.find((p) => p.name === "pino_cabo"));
  near(cabo.min.y, 12);
  near(cabo.max.y, 12 + 28);
  near(new THREE.Box3().setFromObject(parts.find((p) => p.name === "pino_ponta")).min.y, -1.8);
});

test("cor do mandril vem da peça (pop de mandril de alumínio não sai cor de aço)", () => {
  const pop = scene(cyl("luva", 0.5, 0, 1), cyl("cabeca", 0.5, 0, 1), cyl("pino_cabo", 0.3, 0, 7), cyl("pino_ponta", 0.34, -0.45, 0));
  const parts = rivetFromTemplates({ ...blind, style: "pop", stemColor: "#cfd2d6" }, mat, { pop });
  assert.equal(parts.find((p) => p.name === "pino_cabo").material.color.getHexString(), "cfd2d6");
  const cherry = rivetFromTemplates(blind, mat, { cego: cego() });
  assert.equal(cherry.find((p) => p.name === "pino_cabo").material.color.getHexString(), "6b7078");
});
