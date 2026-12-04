import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildCabinet, paintCabinet } from "./buildCabinet.js";
import { emptyCabinet } from "../../domain/tools/cabinet.js";

const NOW = Date.parse("2026-12-04T12:00:00Z");

test("gaveteiro: 1,1 × 1,0 × 0,6 m, com 7 gavetas clicáveis", () => {
  const g = buildCabinet(emptyCabinet("G-01", "Linha 3", 4, 2));
  const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.x - 1.1) <= 0.02, "largura " + size.x);
  assert.ok(Math.abs(size.y - 1.0) <= 0.02, "altura " + size.y);
  assert.ok(Math.abs(size.z - 0.6) <= 0.02, "fundo " + size.z);
  assert.deepEqual([g.userData.id, g.userData.kind], ["G-01", "cabinet"]);
  assert.deepEqual(g.userData.drawers.map((d) => d.userData.drawerId), ["1", "2", "3", "4", "5", "6", "7"]);
  assert.deepEqual([g.position.x, g.position.z], [4, 2]);
  const fundas = g.userData.drawers.slice(5).map((d) => d.userData.frontHeight);
  assert.ok(fundas.every((h) => h > g.userData.drawers[0].userData.frontHeight), "gavetas fundas são mais altas");
});

test("selo: ponto vermelho quando alguma ferramenta está fora ou vencida", () => {
  const c = emptyCabinet("G-01", "Linha 3");
  const g = buildCabinet(c);
  paintCabinet(g, c, NOW);
  assert.equal(g.userData.alert.visible, false);
  c.drawers[2].tools.push({ id: "3-01", type: "furadeira", code: "FER-1", name: "F", out: { who: "J. Silva", since: "2026-12-01T00:00:00Z" } });
  paintCabinet(g, c, NOW);
  assert.equal(g.userData.alert.visible, true);
});
