import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createDrawerView, drawerFocus, DRAWER } from "./drawerView.js";
import { buildCabinet } from "./buildCabinet.js";
import { emptyCabinet } from "../../domain/tools/cabinet.js";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const tool = (id, extra = {}) => ({ id, type: "chave-mandril", size: "unica", code: "FER-" + id, name: "Chave", out: null, ...extra });

// Modelos falsos: um cubo compartilhado por tipo; conta quantas vezes foi pedido.
function fakeModels() {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const calls = [];
  return { calls, geo, get: async (type) => (calls.push(type), new THREE.Mesh(geo, new THREE.MeshBasicMaterial())) };
}

function setup() {
  const scene = new THREE.Scene();
  const cabinet = emptyCabinet("G-01", "Linha 3");
  cabinet.drawers[0].tools = [tool("1-01"), tool("1-02", { out: { who: "J. Silva", since: "2026-12-02T00:00:00Z" } }), tool("1-03")];
  const group = buildCabinet(cabinet);
  scene.add(group);
  const models = fakeModels();
  const view = createDrawerView({ scene }, { models, reducedMotion: true, now: () => NOW });
  return { scene, cabinet, group, models, view };
}

const settle = () => new Promise((r) => setTimeout(r, 0));
const toolsIn = (drawer) => {
  const found = [];
  drawer.traverse((o) => o.userData.toolModel && found.push(o.userData.toolId));
  return found;
};

test("abrir: modelos só das ferramentas presentes; a que está fora deixa o recorte vazio", async () => {
  const { cabinet, group, models, view } = setup();
  assert.equal(models.calls.length, 0, "nada carrega antes de abrir");
  view.open(group, cabinet, "1");
  await settle();
  const drawer = group.userData.drawers[0];
  assert.deepEqual(toolsIn(drawer).sort(), ["1-01", "1-03"]);
  assert.equal(drawer.position.z, drawer.userData.closedZ + DRAWER.slide, "movimento reduzido: aberta na hora");
  assert.equal(view.openId(), "G-01/1");
});

test("fechar: descarta espuma e etiquetas e devolve a gaveta; os modelos compartilhados ficam", async () => {
  const { cabinet, group, models, view } = setup();
  view.open(group, cabinet, "1");
  await settle();
  const created = [];
  group.userData.drawers[0].traverse((o) => o.userData.drawerContent && o.traverse((c) => c.geometry && c.geometry !== models.geo && created.push(c.geometry)));
  assert.ok(created.length > 0);
  let disposed = 0;
  created.forEach((g) => g.addEventListener("dispose", () => disposed++));
  view.close();
  assert.equal(disposed, created.length);
  const drawer = group.userData.drawers[0];
  assert.equal(drawer.position.z, drawer.userData.closedZ);
  assert.equal(toolsIn(drawer).length, 0);
  assert.equal(view.openId(), null);
});

test("abrir e fechar 50 vezes não acumula objetos", async () => {
  const { scene, cabinet, group, view } = setup();
  const count = () => {
    let n = 0;
    scene.traverse(() => n++);
    return n;
  };
  const before = count();
  for (let i = 0; i < 50; i++) {
    view.open(group, cabinet, String((i % 7) + 1));
    if (i % 2) await settle();
    view.close();
  }
  await settle();
  assert.equal(count(), before);
});

test("clicar numa ferramenta (ou no recorte vazio) devolve o id dela", async () => {
  const { cabinet, group, view } = setup();
  view.open(group, cabinet, "1");
  await settle();
  group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0));
  const ids = [];
  group.userData.drawers[0].traverse((o) => o.userData.toolId && o.userData.hole && ids.push(o));
  for (const hole of ids) {
    const p = hole.getWorldPosition(new THREE.Vector3());
    ray.set(new THREE.Vector3(p.x, 5, p.z), new THREE.Vector3(0, -1, 0));
    assert.equal(view.pick(ray), hole.userData.toolId);
  }
  assert.equal(ids.length, 3);
});

test("vista da gaveta: câmera de frente para o gaveteiro, perto e na altura da gaveta", () => {
  const v = drawerFocus({ x: 10, z: 5, rotation: 90 }, { x: 10.7, y: 0.9, z: 5 });
  assert.ok(Math.abs(v.angle - Math.PI / 2) < 1e-9);
  assert.equal(v.y, 0.9);
  assert.ok(v.radius > 0.8 && v.radius < 2.5);
  assert.ok(Math.abs(v.x - 10.7) < 0.01, "deslocada para a direita da gaveta (vista de frente)");
  assert.ok(v.z < 5, "direita de quem olha de +x é -z");
  const c = drawerFocus({ x: 10, z: 5, rotation: 90 }, { x: 10.7, y: 0.9, z: 5 }, 0);
  assert.deepEqual([c.x, c.z], [10.7, 5], "tela estreita: centralizada");
});

// Revisão final: o modelo normalizado vem com escala e posição próprias (caixa 1×1×1); a gaveta
// não pode sobrescrevê-las, senão a ferramenta sai do tamanho e do lugar do recorte.
test("cada ferramenta ocupa exatamente o seu recorte (modelo com escala própria)", async () => {
  const scene = new THREE.Scene();
  const cabinet = emptyCabinet("G-01", "Linha 3");
  cabinet.drawers[0].tools = [tool("1-01", { type: "torquimetro" }), tool("1-02")];
  const group = buildCabinet(cabinet);
  scene.add(group);
  const geo = new THREE.BoxGeometry(0.5, 0.25, 4);
  const models = {
    get: async () => {
      const fitted = new THREE.Group(); // como normalize(): filho deslocado, escala que leva a 1×1×1
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
      mesh.position.set(3, 0.125, -1);
      fitted.add(mesh);
      fitted.scale.set(2, 4, 0.25);
      fitted.position.set(-6, 0, 0.25);
      return fitted;
    },
  };
  const view = createDrawerView({ scene }, { models, reducedMotion: true });
  view.open(group, cabinet, "1");
  await settle();
  group.updateMatrixWorld(true);
  const drawer = group.userData.drawers[0];
  const placed = [];
  drawer.traverse((o) => o.userData.toolModel && placed.push(o));
  assert.equal(placed.length, 2);
  for (const m of placed) {
    const hole = [];
    drawer.traverse((o) => o.userData.hole && o.userData.toolId === m.userData.toolId && hole.push(o));
    const box = new THREE.Box3().setFromObject(m);
    const size = box.getSize(new THREE.Vector3());
    const holeBox = new THREE.Box3().setFromObject(hole[0]);
    const want = m.userData.toolId === "1-01" ? [0.42, 0.035, 0.05] : [0.11, 0.02, 0.045];
    assert.ok(Math.abs(size.x - want[0]) < 0.002 && Math.abs(size.y - want[1]) < 0.002 && Math.abs(size.z - want[2]) < 0.002, m.userData.toolId + " " + size.toArray());
    const c = box.getCenter(new THREE.Vector3()), hc = holeBox.getCenter(new THREE.Vector3());
    assert.ok(Math.abs(c.x - hc.x) < 0.002 && Math.abs(c.z - hc.z) < 0.002, "centrada no recorte " + [c.x - hc.x, c.z - hc.z]);
    assert.ok(Math.abs(box.min.y - (holeBox.max.y)) < 0.002, "apoiada no fundo do recorte");
  }
});

// Wel: o código de cada ferramenta aparece ao passar o mouse sobre ela.
test("mouse sobre a ferramenta mostra o código dela; sair tira e libera", async () => {
  const { group, cabinet, view } = setup();
  view.open(group, cabinet, "1");
  await settle();
  const sprites = () => {
    const out = [];
    group.traverse((o) => o.isSprite && out.push(o));
    return out;
  };
  const base = sprites().length; // o selo "Falta" da 1-02
  view.hover("1-01");
  const shown = sprites();
  assert.equal(shown.length, base + 1);
  const tag = shown.find((s) => s.userData.hoverTag);
  assert.equal(tag.userData.text, "FER-1-01");
  view.hover("1-01");
  assert.equal(sprites().find((s) => s.userData.hoverTag), tag, "mesma ferramenta: não refaz");
  let freed = false;
  tag.material.addEventListener("dispose", () => (freed = true));
  view.hover(null);
  assert.equal(sprites().length, base);
  assert.equal(freed, true);
  view.highlight("1-03");
  view.hover("1-03");
  assert.equal(sprites().filter((s) => s.userData.hoverTag).length, 0, "a destacada já mostra o código");
  view.hover("1-02");
  assert.equal(sprites().find((s) => s.userData.hoverTag)?.userData.text, "FER-1-02", "a que está fora também");
  view.close();
  assert.equal(sprites().length, 0);
});

// Wel: além do código, a ferramenta sob o mouse dá uma leve subida.
test("mouse sobre a ferramenta: ela sobe um pouco e volta ao sair", async () => {
  const scene = new THREE.Scene();
  const cabinet = emptyCabinet("G-01", "Linha 3");
  cabinet.drawers[0].tools = [tool("1-01"), tool("1-02")];
  const group = buildCabinet(cabinet);
  scene.add(group);
  const view = createDrawerView({ scene }, { models: fakeModels(), reducedMotion: false });
  view.open(group, cabinet, "1");
  view.update(1); // termina de abrir
  await settle();
  const holders = {};
  group.traverse((o) => o.userData.toolModel && (holders[o.userData.toolId] = o));
  const base = holders["1-01"].position.y;
  view.hover("1-01");
  view.update(0.05);
  const mid = holders["1-01"].position.y;
  assert.ok(mid > base && mid < base + DRAWER.lift, "sobe aos poucos");
  view.update(1);
  assert.ok(Math.abs(holders["1-01"].position.y - (base + DRAWER.lift)) < 1e-4);
  assert.equal(holders["1-02"].position.y, base, "as outras ficam");
  view.hover("1-02");
  view.update(1);
  assert.ok(Math.abs(holders["1-01"].position.y - base) < 1e-4, "a anterior desce");
  assert.ok(Math.abs(holders["1-02"].position.y - (base + DRAWER.lift)) < 1e-4);
  view.hover(null);
  view.update(1);
  assert.ok(Math.abs(holders["1-02"].position.y - base) < 1e-4);
  assert.ok(DRAWER.lift > 0.01 && DRAWER.lift <= 0.03, "subida leve");
});

// Wel: o recorte da espuma no formato exato da ferramenta (não um retângulo).
test("recorte no formato da ferramenta: o canto vazio de um modelo em L continua sendo espuma", async () => {
  const scene = new THREE.Scene();
  const cabinet = emptyCabinet("G-01", "Linha 3");
  cabinet.drawers[0].tools = [tool("1-01", { type: "lixadeira" }), tool("1-02", { type: "lixadeira", out: { who: "Ana", since: "2026-12-02T00:00:00Z" } })];
  const group = buildCabinet(cabinet);
  scene.add(group);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const models = {
    get: async () => {
      const g = new THREE.Group(); // L na caixa 1×1×1: barra na frente (z+) e braço à esquerda
      const bar = new THREE.Mesh(geo);
      bar.scale.set(1, 1, 0.3);
      bar.position.set(0, 0.5, 0.35);
      const arm = new THREE.Mesh(geo);
      arm.scale.set(0.3, 1, 0.7);
      arm.position.set(-0.35, 0.5, -0.15);
      g.add(bar, arm);
      return g;
    },
  };
  const view = createDrawerView({ scene }, { models, reducedMotion: true });
  view.open(group, cabinet, "1");
  await settle();
  group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const down = (x, z) => (ray.set(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0)), view.pick(ray));
  for (const id of ["1-01", "1-02"]) {
    const floors = [];
    group.traverse((o) => o.userData.hole && o.userData.toolId === id && floors.push(o));
    const c = floors[0].getWorldPosition(new THREE.Vector3());
    // tamanho genérico 0,15 × 0,08: barra em z+ (frente), canto vazio em x+ z-
    assert.equal(down(c.x - 0.02, c.z + 0.028), id, id + ": na barra do L é recorte");
    assert.equal(down(c.x + 0.04, c.z - 0.02), null, id + ": no canto vazio do L é espuma");
  }
});
