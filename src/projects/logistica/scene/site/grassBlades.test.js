import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createGrassBlades } from "./grassBlades.js";
import { createWind } from "./treeWind.js";

const camera = (x, y, z, alvo = [x, 0, z - y]) => {
  const c = new THREE.PerspectiveCamera(45, 1.5, 0.5, 5000);
  c.position.set(x, y, z);
  c.lookAt(...alvo);
  c.updateMatrixWorld();
  return c;
};
const fabrica = { buildings: [] };
const novo = () => {
  const root = new THREE.Group();
  return { root, g: createGrassBlades(root, { wind: createWind() }) };
};

test("começa desligada e liga", () => {
  const { g } = novo();
  assert.equal(g.mesh.visible, false);
  g.setEnabled(true);
  g.update(camera(0, 40, 40, [0, 0, 0]));
  assert.equal(g.mesh.visible, true);
});

test("longe demais some", () => {
  const { g } = novo();
  g.setEnabled(true);
  g.update(camera(0, 400, 400, [0, 0, 0]));
  assert.equal(g.mesh.visible, false);
});

test("desligada não aparece mesmo perto; olhando para o céu também some", () => {
  const { g } = novo();
  g.update(camera(0, 40, 40, [0, 0, 0]));
  assert.equal(g.mesh.visible, false);
  g.setEnabled(true);
  g.update(camera(0, 40, 40, [0, 80, 0]));
  assert.equal(g.mesh.visible, false, "sem cruzamento com o chão");
});

test("quantidade de tufos dentro do alvo", () => {
  const { g } = novo();
  assert.ok(g.mesh.count <= 100000 && g.mesh.count > 50000, String(g.mesh.count));
});

test("máscara é refeita ao andar e no sync", () => {
  const { g } = novo();
  g.setEnabled(true);
  g.update(camera(0, 40, 40, [0, 0, 0]));
  let v = g.texture.version;
  g.sync(fabrica);
  g.update(camera(0, 40, 40, [0, 0, 0]));
  assert.ok(g.texture.version > v, "sync refaz");
  v = g.texture.version;
  g.update(camera(5, 40, 40, [5, 0, 0]));
  assert.equal(g.texture.version, v, "5 m não refaz");
  g.update(camera(40, 40, 40, [40, 0, 0]));
  assert.ok(g.texture.version > v, "40 m refaz");
});

test("a máscara tira o gramado dos prédios", () => {
  const { g } = novo();
  g.setEnabled(true);
  g.sync({ buildings: [{ id: "P", type: "predio", x: 0, z: 0, width: 20, depth: 20, rotation: 0 }] });
  g.update(camera(0, 40, 40, [0, 0, 0]));
  const { data, width } = g.texture.image;
  assert.equal(data[(width / 2) * width + width / 2], 0, "centro, em cima do prédio");
  assert.equal(data.some((v) => v === 255), true);
});

test("dispose libera geometria, material e textura", () => {
  const { g, root } = novo();
  const vistos = [];
  for (const [nome, o] of [["geo", g.mesh.geometry], ["mat", g.mesh.material], ["tex", g.texture]]) o.addEventListener("dispose", () => vistos.push(nome));
  g.dispose();
  assert.deepEqual(vistos.sort(), ["geo", "mat", "tex"]);
  assert.equal(root.children.length, 0);
});

test("folhas ficam fora do passo de normal/profundidade do AO (lá não há o shader que espalha os tufos)", () => {
  const root = new THREE.Group();
  const blades = createGrassBlades(root, { wind: createWind() });
  assert.equal(blades.mesh.userData.noAO, true);
  blades.dispose();
});
