import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createToolboxView } from "./toolboxView.js";
import { LID, packTrays } from "../../domain/tools/toolbox.js";

const geo = new THREE.BoxGeometry(1, 1, 1);
const material = new THREE.MeshBasicMaterial();
const models = () => ({ get: async () => new THREE.Mesh(geo, material) });
const settle = () => new Promise((r) => setTimeout(r, 0));
const HOME = { position: new THREE.Vector3(-1.2, 0.9, 0.2), quaternion: new THREE.Quaternion(), scale: 1 };
const camera = new THREE.PerspectiveCamera(30, 1.6, 0.1, 100);
camera.position.set(0, 2.2, 1.9);
camera.lookAt(0, 0.7, 0.2);
camera.updateMatrixWorld();
const poseOf = () => HOME;
const item = (n, state = "separada", type = "chave-mandril") => ({ key: "G-01|" + n, ref: { cabinetId: "G-01", toolId: String(n) }, tool: { id: String(n), type, code: "F" + n }, state });
let kept = new Map();
const stateOf = (items, extra = {}) => ({ view: "aberta", barPx: 60, items, spots: (kept = packTrays(items, kept)), tray: 0, latched: false, ...extra });
function make(opts = {}) {
  kept = new Map();
  const view = createToolboxView({ models: models(), ...opts });
  view.place({ x: 0, z: 0, rotation: 0 });
  view.pick = ((pick) => (ndc) => pick(ndc, camera))(view.pick);
  return view;
}
const run = (view, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds; t += dt) view.update(dt);
};
const toolsIn = (view) => view.root.children.filter((o) => o.userData.boxKey);
const at = (view, n) => toolsIn(view).find((o) => o.userData.boxKey === "G-01|" + n);
async function opened(items = [], opts) {
  const view = make(opts);
  view.sync(stateOf(items), { poseOf });
  await settle();
  run(view, 1);
  return view;
}

test("item novo sai da pose dada e termina no lugar dele na bandeja", async () => {
  const view = await opened();
  view.sync(stateOf([item(1)]), { poseOf });
  await settle();
  view.update(0);
  assert.ok(at(view, 1).position.distanceTo(HOME.position) < 1e-6, "começa na gaveta");
  assert.equal(view.active(), true);
  run(view, 0.6);
  assert.deepEqual(view.homing(), []);
  const p = at(view, 1).position;
  const spot = view.slotPoint("G-01|1");
  assert.ok(Math.hypot(p.x - spot.x, p.z - spot.z) < 0.15 && p.distanceTo(HOME.position) > 0.3, "no recorte");
});

test("tocar, destocar e tocar no meio do voo: um objeto por ferramenta, sem salto entre quadros", async () => {
  const view = await opened();
  let last = null;
  const step = (seconds) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      view.update(1 / 60);
      const all = toolsIn(view);
      assert.ok(all.length <= 1);
      if (!all.length) continue;
      if (last) assert.ok(all[0].position.distanceTo(last) < 0.2, "salto de " + all[0].position.distanceTo(last));
      last = all[0].position.clone();
    }
  };
  view.sync(stateOf([item(1)]), { poseOf });
  await settle();
  step(0.2);
  view.sync(stateOf([]), { poseOf });
  step(0.1);
  view.sync(stateOf([item(1)]), { poseOf });
  step(0.8);
  assert.equal(toolsIn(view).length, 1);
  assert.deepEqual(view.homing(), []);
});

test("primeira sincronização com itens (cena refeita): já no lugar, nada voando", async () => {
  const view = make();
  view.sync(stateOf([item(1), item(2)]), { poseOf: () => assert.fail("não deve pedir a pose") });
  await settle();
  view.update(0);
  const p = at(view, 1).position.clone();
  run(view, 1);
  assert.ok(at(view, 1).position.x - p.x < 1e-6);
  assert.equal(toolsIn(view).length, 2);
});

test("três novas na mesma leva saem uma depois da outra", async () => {
  const view = await opened();
  view.sync(stateOf([item(1), item(2), item(3)]), { poseOf });
  await settle();
  run(view, 0.1);
  const gone = [1, 2, 3].map((n) => at(view, n).position.distanceTo(HOME.position));
  assert.ok(gone[0] > gone[1] && gone[1] > gone[2], gone.join(" "));
  assert.equal(gone[2], 0);
});

test("item removido volta para a origem e só então some", async () => {
  const view = await opened([item(1)]);
  view.sync(stateOf([]), { poseOf });
  run(view, 0.2);
  assert.deepEqual(view.homing(), [{ cabinetId: "G-01", toolId: "1" }]);
  assert.equal(toolsIn(view).length, 1);
  run(view, 0.5);
  assert.equal(toolsIn(view).length, 0);
  assert.deepEqual(view.homing(), []);
});

test("movimento reduzido: aparece no lugar na hora e some na hora", async () => {
  const view = await opened([], { reducedMotion: true });
  view.sync(stateOf([item(1)]), { poseOf });
  await settle();
  view.update(1 / 60);
  const p = at(view, 1).position.clone();
  run(view, 0.5);
  assert.ok(at(view, 1).position.distanceTo(p) < 1e-6);
  view.sync(stateOf([]), { poseOf });
  assert.equal(toolsIn(view).length, 0);
});

const ndcOf = (view, point) => new THREE.Vector2().copy(point.clone().project(camera));

test("só a gaveta aberta mostra ferramentas; o toque acha a ferramenta, o vazio da caixa e o lado de fora", async () => {
  const items = Array.from({ length: 12 }, (_, i) => item(i + 1, "comigo", "furadeira"));
  const view = await opened(items);
  const first = items.filter((i) => kept.get(i.key).tray === 0).length;
  assert.ok(first < 12);
  assert.equal(toolsIn(view).filter((o) => o.visible).length, first);
  assert.equal(view.pick(ndcOf(view, at(view, 1).position)), "G-01|1");
  assert.equal(view.pick(new THREE.Vector2(0, 0.95)), null);
  view.sync(stateOf(items, { tray: 1 }), { poseOf });
  run(view, 0.8);
  assert.equal(at(view, 1).visible, false);
  assert.equal(toolsIn(view).filter((o) => o.visible).length, items.filter((i) => kept.get(i.key).tray === 1).length);
});

test("devolvendo: sai na hora, espera em cima da gaveta e só pousa quando o registro confirma", async () => {
  const view = await opened([item(1, "marcada"), item(2, "comigo")]);
  const slot = at(view, 1).position.clone();
  const going = [item(1, "devolvendo"), item(2, "comigo")];
  view.sync(stateOf(going), { poseOf });
  run(view, 0.15);
  assert.ok(at(view, 1).position.distanceTo(slot) > 0.02, "já saiu");
  run(view, 3); // servidor lento
  const held = at(view, 1).position.clone();
  assert.ok(at(view, 1).visible && held.distanceTo(HOME.position) > 0.02 && held.distanceTo(HOME.position) < held.distanceTo(slot), "perto da gaveta, sem pousar");
  assert.deepEqual([view.homing(), at(view, 2).visible], [[], true]);
  assert.equal(view.pick(ndcOf(view, held)), null); // não rouba o toque da gaveta
  view.sync(stateOf([item(2, "comigo")]), { poseOf });
  view.update(1 / 60);
  assert.ok(at(view, 1).position.distanceTo(held) < 0.2, "continua de onde estava");
  run(view, 0.3);
  assert.equal(at(view, 1), undefined);
});

test("devolução recusada: a ferramenta volta para o lugar dela na caixa", async () => {
  const view = await opened([item(1, "marcada")]);
  const slot = at(view, 1).position.clone();
  view.sync(stateOf([item(1, "devolvendo")]), { poseOf });
  run(view, 1);
  view.sync(stateOf([item(1, "marcada")]), { poseOf });
  run(view, 1);
  assert.ok(at(view, 1).position.distanceTo(slot) < 1e-6);
});

test("outro gaveteiro em uso: o carrinho vai até ele com as ferramentas, sem salto e sem voo", async () => {
  const view = await opened([item(1)]);
  const from = at(view, 1).position.clone();
  view.place({ x: 3, z: 1, rotation: 0 });
  view.update(1 / 60);
  assert.ok(at(view, 1).position.distanceTo(from) < 0.2);
  run(view, 1);
  assert.ok(at(view, 1).position.distanceTo(from.clone().add(new THREE.Vector3(3, 0, 1))) < 1e-6);
  assert.deepEqual(view.homing(), []);
});

test("fechada não aparece; na faixa (celular) o carrinho fica no hangar", async () => {
  const view = make();
  view.sync(stateOf([], { view: "fechada" }), { poseOf });
  view.update(1 / 60);
  assert.equal(view.active(), false);
  view.sync(stateOf([], { view: "faixa" }), { poseOf });
  run(view, 3);
  assert.equal(view.active(), true);
  assert.equal(view.root.getObjectByName("toolCart").visible, true);
});

test("descarte libera o que criou sem tocar nos modelos compartilhados", async () => {
  const view = await opened([item(1)]);
  let shared = 0, own = 0;
  geo.addEventListener("dispose", () => shared++);
  view.root.traverse((o) => o.geometry && o.geometry !== geo && !o.geometry.userData.shared && o.geometry.addEventListener("dispose", () => own++));
  view.dispose();
  assert.equal(shared, 0);
  assert.ok(own > 0);
});

// 12 furadeiras ocupam várias gavetas
const many = (n = 12) => Array.from({ length: n }, (_, i) => item(i + 1, "comigo", "furadeira"));
const frontOf = (view, i) => {
  let front = null;
  view.root.traverse((o) => o.userData.drawer === i && (front = o));
  return new THREE.Box3().setFromObject(front).getCenter(new THREE.Vector3());
};

test("trocar de gaveta: a ferramenta vai junto com a que fecha e some; a nova traz as dela", async () => {
  const view = await opened(many());
  const inside = many().find((i) => kept.get(i.key).tray === 1).key;
  const from = at(view, 1).position.clone();
  view.sync(stateOf(many(), { tray: 1 }), { poseOf });
  run(view, 0.15);
  assert.ok(at(view, 1).visible && at(view, 1).position.distanceTo(from) > 0.01, "fecha levando a ferramenta");
  run(view, 1);
  assert.equal(at(view, 1).visible, false);
  assert.equal(toolsIn(view).find((o) => o.userData.boxKey === inside).visible, true);
});

test("trocar 4 vezes seguidas com ferramentas no ar: uma aberta no fim, sem cópia nem salto", async () => {
  const items = many();
  const view = await opened(items);
  const more = [...items, item(20), item(21)];
  let last = new Map();
  const step = (seconds) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      view.update(1 / 60);
      const now = new Map(toolsIn(view).filter((o) => o.visible).map((o) => [o.userData.boxKey, o.position.clone()]));
      for (const [k, p] of now) if (last.has(k)) assert.ok(p.distanceTo(last.get(k)) < 0.2, k + " saltou " + p.distanceTo(last.get(k)));
      last = now;
    }
  };
  for (const tray of [1, 0, 2, 1]) {
    view.sync(stateOf(more, { tray }), { poseOf });
    await settle();
    step(0.08);
  }
  step(1.5);
  assert.equal(toolsIn(view).length, more.length);
  const seen = toolsIn(view).filter((o) => o.visible).map((o) => o.userData.boxKey);
  assert.deepEqual(seen.sort(), more.filter((i) => kept.get(i.key).tray === 1).map((i) => i.key).sort());
});

test("sexta gaveta: a caixa cresce sem mexer nas ferramentas e depois volta ao normal", async () => {
  const items = many(30);
  const few = items.slice(0, 2);
  const view = await opened(few);
  const drawers = () => { const s = new Set(); view.root.traverse((o) => o.userData.drawer >= 0 && s.add(o.userData.drawer)); return s.size; };
  assert.equal(drawers(), 5);
  view.sync(stateOf(items), { poseOf });
  await settle();
  run(view, 3);
  assert.ok(drawers() > 5);
  assert.ok(at(view, 1).visible && at(view, 1).position.distanceTo(view.slotPoint("G-01|1")) < 1e-6);
  view.sync(stateOf(few), { poseOf });
  run(view, 3);
  assert.equal(drawers(), 5);
  assert.equal(at(view, 1).visible, true);
});

test("tampa: abre no lugar da gaveta, mostra as ferramentas dela e o toque nela a encontra", async () => {
  const view = await opened(many(2));
  kept = packTrays([...many(2), item(50)], kept, LID);
  const items = [...many(2), item(50)];
  view.sync(stateOf(items, { tray: LID }), { poseOf });
  await settle();
  run(view, 3);
  assert.deepEqual(toolsIn(view).filter((o) => o.visible).map((o) => o.userData.boxKey), ["G-01|50"]);
  assert.equal(view.pick(ndcOf(view, at(view, 50).position)), "G-01|50");
  view.sync(stateOf(items, { tray: 0 }), { poseOf });
  run(view, 2);
  assert.equal(at(view, 50).visible, false);
  let lid;
  view.root.traverse((o) => o.userData.drawer === LID && (lid = o));
  assert.equal(view.pick(ndcOf(view, lid.localToWorld(new THREE.Vector3(0.2, 0.02, 0.2)))), "gaveta:" + LID);
});

test("toque: frente de gaveta diz qual é; com as travas batidas nada fica aberto", async () => {
  const view = await opened(many(2));
  assert.equal(view.pick(ndcOf(view, frontOf(view, 0))), "gaveta:0");
  view.sync(stateOf(many(2), { tray: 4 }), { poseOf });
  run(view, 1);
  for (const i of [0, 1, 2, 3, 4]) assert.equal(view.pick(ndcOf(view, frontOf(view, i))), "gaveta:" + i, "a de baixo aberta deixa as outras à mostra");
  view.sync(stateOf(many(2), { latched: true }), { poseOf });
  run(view, 0.6);
  assert.deepEqual(toolsIn(view).filter((o) => o.visible), []);
  assert.equal(view.pick(ndcOf(view, frontOf(view, 1))), "gaveta:1");
});

test("toque: nunca acerta ferramenta nem recorte de gaveta fechada, mesmo já tendo sido aberta", async () => {
  const items = many();
  const view = await opened(items);
  for (const tray of [1, 2, 0]) {
    view.sync(stateOf(items, { tray }), { poseOf });
    run(view, 1);
  }
  const ndc = new THREE.Vector2();
  for (let y = -1; y < 0.4; y += 0.004)
    for (let x = -0.3; x <= 0.3; x += 0.05) {
      const key = view.pick(ndc.set(x, y));
      if (key?.startsWith("G-01|")) assert.equal(kept.get(key).tray, 0, key + " em " + x + ", " + y);
    }
});

test("o modelo do Blender chega com a caixa aberta: ela troca sem fechar a gaveta nem mexer nas ferramentas", async () => {
  const { readFile } = await import("node:fs/promises");
  const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
  const { loadChestModel, resetChestModel } = await import("./chestModel.js");
  const buf = await readFile(new URL("../../../../../public/models/caixa/caixa.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "");
  resetChestModel();
  let arrive;
  loadChestModel({ load: () => new Promise((r) => (arrive = r)) });
  const view = await opened([item(1)]);
  assert.equal(view.needsEnvironment(), false);
  const before = at(view, 1).position.clone();
  arrive(scene);
  await settle();
  view.update(1 / 60);
  assert.ok(view.root.getObjectByName("trava_E"));
  assert.equal(view.root.children.filter((o) => o.name === "toolChest").length, 1);
  assert.ok(at(view, 1).position.distanceTo(before) < 0.02, "a ferramenta fica onde estava");
  assert.equal(view.needsEnvironment(), true);
  view.setEnvironment(new THREE.Texture());
  assert.equal(view.needsEnvironment(), false);
  view.dispose();
  resetChestModel();
});
