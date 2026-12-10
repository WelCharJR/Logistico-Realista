import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildBrocario } from "./buildBrocario.js";
import { setBit } from "../../domain/tools/brocarioEdits.js";
import { BROCARIO, emptyBrocario } from "../../domain/tools/brocario.js";

test("modelo: caixa com tampa (vidro), brocas em pé e uma etiqueta por furo", () => {
  const g = buildBrocario(emptyBrocario("BRO-01", "Brocas", 4, -2));
  assert.equal(g.userData.kind, "brocario");
  assert.equal(g.userData.id, "BRO-01");
  assert.ok(g.userData.lid, "tem tampa com dobradiça");
  assert.ok(g.userData.lid.userData.glass?.material.transparent, "a tampa tem vidro");
  assert.equal(g.userData.bits.size, 10, "10 furos com broca na caixa nova");
  assert.equal(g.userData.labels.size, 12, "etiqueta em todos os furos, mesmo vazios");
  const bit = g.userData.bits.get("1");
  assert.ok(bit.geometry.parameters.height <= BROCARIO.lidH, "a broca cabe dentro da tampa");
  assert.ok(Math.abs(bit.position.y - bit.geometry.parameters.height / 2 - BROCARIO.h) < 1e-6, "a broca sai do forro, para cima");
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
  const a = thin.userData.bits.get("1").geometry.parameters;
  const b = thick.userData.bits.get("1").geometry.parameters;
  assert.ok(b.radiusTop > a.radiusTop);
  assert.ok(b.height > a.height);
});

test("modelo: furo vazio não tem broca", () => {
  const g = buildBrocario({ ...emptyBrocario("BRO-01", "B", 0, 0) });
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
