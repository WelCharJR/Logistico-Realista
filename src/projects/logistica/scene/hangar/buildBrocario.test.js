import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { BIT_SINK, INSERT_TOP, buildBrocario } from "./buildBrocario.js";
const heightOf = (o) => { const b = new THREE.Box3().setFromObject(o); return b.max.y - b.min.y; };
import { setBit } from "../../domain/tools/brocarioEdits.js";
import { BROCARIO, emptyBrocario } from "../../domain/tools/brocario.js";

test("modelo: caixa com tampa (vidro), brocas em pé e uma etiqueta por furo", () => {
  const g = buildBrocario(emptyBrocario("BRO-01", "Brocas", 4, -2));
  assert.equal(g.userData.kind, "brocario");
  assert.equal(g.userData.id, "BRO-01");
  assert.ok(g.userData.lid, "tem tampa com dobradiça");
  assert.ok(g.userData.lid.userData.glass?.material.transparent, "a tampa tem vidro");
  assert.equal(g.userData.bits.size, 12, "12 furos com broca na caixa nova");
  assert.equal(g.userData.labels.size, 12, "etiqueta em todos os furos, mesmo vazios");
  const bit = g.userData.bits.get("1");
  assert.ok(heightOf(bit) - BIT_SINK <= BROCARIO.lidH - 0.02, "a broca cabe dentro da tampa");
  assert.ok(Math.abs(bit.position.y - (INSERT_TOP - BIT_SINK)) < 1e-6, "a broca sai do forro, para cima");
  const label = g.userData.labels.get("1");
  assert.ok(label.position.y > BROCARIO.h, "a etiqueta fica acima do forro, à vista");
  assert.equal(label.position.x, bit.position.x, "a etiqueta fica no mesmo x da broca");
  assert.ok(label.position.z > bit.position.z, "a etiqueta fica à frente da broca (embaixo dela para quem olha)");
  assert.equal(g.position.x, 4);
  assert.equal(g.position.z, -2);
});

test("modelo: broca mais larga é mais grossa e mais alta quando é mais comprida", () => {
  const layout = { brocarios: [emptyBrocario("BRO-01", "B", 0, 0)] };
  const thin = buildBrocario(setBit(layout, "BRO-01", "1", { d: 2, l: 60 }).layout.brocarios[0]);
  const thick = buildBrocario(setBit(layout, "BRO-01", "1", { d: 10, l: 150 }).layout.brocarios[0]);
  const box = (g) => new THREE.Box3().setFromObject(g.userData.bits.get("1"));
  const [a, b] = [box(thin), box(thick)];
  assert.ok(b.max.x - b.min.x > (a.max.x - a.min.x) * 3);
  assert.ok(b.max.y - b.min.y > a.max.y - a.min.y);
});

test("modelo: furo vazio não tem broca", () => {
  const b = emptyBrocario("BRO-01", "B", 0, 0);
  b.bits[10] = { id: "11", d: null, l: null, s: null, t: null };
  const g = buildBrocario(b);
  assert.equal(g.userData.bits.has("11"), false);
  assert.ok(g.userData.labels.has("11"));
});

test("tampa: abre ao selecionar e fecha ao sair", async () => {
  const { createBrocarioControl } = await import("./brocarioControl.js");
  const g = buildBrocario(emptyBrocario("BRO-01", "B", 0, 0));
  const scene = new THREE.Scene();
  const stage = { scene, brocarioMeshes: new Map([["BRO-01", g]]), reducedMotion: true };
  const control = createBrocarioControl(stage);
  control.sync("BRO-01");
  control.update(0.3);
  assert.ok(g.userData.lid.rotation.x < -1, "tampa levantada");
  control.sync(null);
  control.update(0.3);
  assert.ok(Math.abs(g.userData.lid.rotation.x) < 1e-9);
});

// Revisão: "glitches" na caixa eram faces no mesmo plano (topo da caixa = forro; furo = forro)
// brigando na tela. Cada camada fica pelo menos meio milímetro acima da de baixo.
test("modelo: forro, furo e etiqueta não ficam no mesmo plano (sem tremido)", () => {
  const g = buildBrocario(emptyBrocario("BRO-01", "B", 0, 0));
  assert.ok(INSERT_TOP - BROCARIO.h >= 0.001, "forro acima da borda da caixa");
  const disc = g.children.find((o) => o.userData.hole);
  const top = disc.position.y + disc.geometry.parameters.height / 2;
  assert.ok(disc.position.y - disc.geometry.parameters.height / 2 >= INSERT_TOP + 0.0003, "furo acima do forro");
  assert.ok(g.userData.labels.get("1").position.y >= top + 0.0005, "etiqueta acima do furo");
});

test("modelo: 8 colunas = 16 furos e caixa mais larga", () => {
  const g = buildBrocario({ ...emptyBrocario("BRO-01", "B", 0, 0), cols: 8, bits: Array.from({ length: 16 }, (_, i) => ({ id: String(i + 1), d: null, l: null, s: null })) });
  assert.equal(g.userData.labels.size, 16);
  const box = new THREE.Box3().setFromObject(g.userData.lid);
  assert.ok(box.max.x - box.min.x > BROCARIO.w + 0.08);
});

test("modelo: broca faltando some do furo; quebrada fica curta", () => {
  const b = emptyBrocario("BRO-01", "B", 0, 0);
  b.bits[0] = { ...b.bits[0], s: "falta" };
  b.bits[1] = { ...b.bits[1], l: 200, s: "quebrada" };
  const g = buildBrocario(b);
  assert.equal(g.userData.bits.has("1"), false);
  assert.ok(heightOf(g.userData.bits.get("2")) < 0.05);
});

test("modelo: o furo tem o tamanho da broca (um pouco maior), não um disco grande igual para todas", () => {
  const g = buildBrocario(emptyBrocario("BRO-01", "B", 0, 0));
  const r = (id) => g.children.find((o) => o.userData.hole === id).geometry.parameters.radiusTop;
  assert.ok(r("1") < 0.003 && r("1") > 0.00125); // #40 = 2,49 mm
  assert.ok(r("11") > 0.0047); // escareador: cabeça de 9,5 mm
});
