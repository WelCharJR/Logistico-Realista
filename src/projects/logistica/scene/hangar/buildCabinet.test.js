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

test("gaveteiro do Blender: troca só a casca e as frentes; as gavetas continuam grupos próprios", async () => {
  const { loadCabinetModels, resetCabinetModels } = await import("./cabinetModels.js");
  const { dressCabinet } = await import("./buildCabinet.js");
  resetCabinetModels();
  const c = emptyCabinet("G-01", "Linha 3");
  const before = buildCabinet(c); // sem os modelos: desenho em código
  const part = (name) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial());
    m.name = name;
    return new THREE.Group().add(m);
  };
  await loadCabinetModels({ load: (url) => Promise.resolve(part(url.split("/").pop())) });
  dressCabinet(before);
  const after = buildCabinet(c);
  for (const g of [before, after]) {
    assert.ok(g.getObjectByName("casca").getObjectByName("corpo.glb"));
    const [rasa, funda] = [g.userData.drawers[0], g.userData.drawers[6]];
    assert.ok(rasa.getObjectByName("frente").getObjectByName("gaveta-rasa.glb"));
    assert.ok(funda.getObjectByName("frente").getObjectByName("gaveta-funda.glb"));
    assert.equal(rasa.parent, g);
    assert.equal(g.userData.drawers.length, 7);
  }
  dressCabinet(after);
  assert.equal(after.getObjectByName("casca").children.length, 1, "vestir de novo não duplica");
  resetCabinetModels();
});
