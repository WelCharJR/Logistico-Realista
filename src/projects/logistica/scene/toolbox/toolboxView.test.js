import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createToolboxView } from "./toolboxView.js";
import { packTrays } from "../../domain/tools/toolbox.js";

const geo = new THREE.BoxGeometry(1, 1, 1);
const material = new THREE.MeshBasicMaterial();
const models = () => ({ get: async () => new THREE.Mesh(geo, material) });
const settle = () => new Promise((r) => setTimeout(r, 0));
const HOME = { position: new THREE.Vector3(-0.5, 0.7, -8), quaternion: new THREE.Quaternion(), scale: 2 };
const poseOf = () => HOME;
const item = (n, state = "separada", type = "chave-mandril") => ({ key: "G-01|" + n, ref: { cabinetId: "G-01", toolId: String(n) }, tool: { id: String(n), type, code: "F" + n }, state });
let kept = new Map();
const stateOf = (items, extra = {}) => ({ view: "aberta", barPx: 60, items, spots: (kept = packTrays(items, kept)), tray: 0, lid: "aberta", ...extra });
function make(opts = {}) {
  kept = new Map();
  const view = createToolboxView({ models: models(), ...opts });
  view.resize(1280, 800);
  return view;
}
const run = (view, seconds, dt = 1 / 60) => {
  for (let t = 0; t < seconds; t += dt) view.update(dt);
};
const toolsIn = (view) => view.scene.children.filter((o) => o.userData.boxKey);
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

const ndcOf = (view, point) => new THREE.Vector2().copy(point.clone().project(view.camera));

test("só a bandeja atual aparece; o toque acha a ferramenta, o vazio da caixa e o lado de fora", async () => {
  const items = Array.from({ length: 12 }, (_, i) => item(i + 1, "comigo", "furadeira"));
  const view = await opened(items);
  const first = items.filter((i) => kept.get(i.key).tray === 0).length;
  assert.ok(first < 12);
  assert.equal(toolsIn(view).filter((o) => o.visible).length, first);
  assert.equal(view.pick(ndcOf(view, at(view, 1).position)), "G-01|1");
  assert.equal(view.pick(new THREE.Vector2(0, 0.95)), null);
  view.sync(stateOf(items, { tray: 1 }), { poseOf });
  run(view, 0.1);
  assert.equal(at(view, 1).visible, false);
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

test("girar a tela: a caixa continua dentro dela e nada voa", async () => {
  const view = await opened([item(1)]);
  view.resize(375, 812);
  view.update(1 / 60);
  const p = ndcOf(view, at(view, 1).position);
  assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1);
  assert.deepEqual(view.homing(), []);
});

test("fechada e parada não desenha; na faixa a caixa sobe quando chega algo e desce sozinha", async () => {
  const view = make();
  view.sync(stateOf([], { view: "fechada" }), { poseOf });
  view.update(1 / 60);
  assert.equal(view.active(), false);
  view.sync(stateOf([], { view: "faixa" }), { poseOf });
  run(view, 0.3);
  assert.equal(view.active(), false);
  view.sync(stateOf([item(1)], { view: "faixa" }), { poseOf });
  await settle();
  run(view, 0.4);
  assert.ok(view.reveal() > 0.9);
  run(view, 2.5);
  assert.equal(view.active(), false);
});

test("descarte libera o que criou sem tocar nos modelos compartilhados", async () => {
  const view = await opened([item(1)]);
  let shared = 0, own = 0;
  geo.addEventListener("dispose", () => shared++);
  view.scene.traverse((o) => o.geometry && o.geometry !== geo && !o.geometry.userData.shared && o.geometry.addEventListener("dispose", () => own++));
  view.dispose();
  assert.equal(shared, 0);
  assert.ok(own > 0);
});
