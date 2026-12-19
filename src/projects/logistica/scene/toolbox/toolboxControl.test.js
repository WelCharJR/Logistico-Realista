import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createToolboxControl } from "./toolboxControl.js";
import { createDrawerView } from "../hangar/drawerView.js";
import { buildCabinet } from "../hangar/buildCabinet.js";
import { emptyCabinet } from "../../domain/tools/cabinet.js";
import { packTrays } from "../../domain/tools/toolbox.js";

const geo = new THREE.BoxGeometry(1, 1, 1);
const models = { get: async () => new THREE.Mesh(geo, new THREE.MeshBasicMaterial()) };
const settle = () => new Promise((r) => setTimeout(r, 0));
const tool = (id) => ({ id, type: "chave-mandril", size: "unica", code: "FER-" + id, name: "Chave", out: null });

// host falso: guarda os ouvintes (todos em captura) e devolve a medida da tela
function fakeHost() {
  const on = new Map();
  return {
    on,
    clientWidth: 1280,
    clientHeight: 800,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
    addEventListener: (type, fn, opts) => (assert.equal(opts?.capture ?? opts, true), on.set(type, fn)),
    removeEventListener: (type, fn) => on.get(type) === fn && on.delete(type),
  };
}
const event = (x, y, extra = {}) => {
  const e = { clientX: x, clientY: y, button: 0, buttons: 0, pointerId: 1, stopped: false, stopPropagation: () => (e.stopped = true), preventDefault() {}, ...extra };
  return e;
};

async function setup({ reducedMotion = false } = {}) {
  const cabinet = emptyCabinet("G-01", "Linha", 0, 0);
  cabinet.drawers[0].tools = [tool("1-01"), tool("1-02")];
  const group = buildCabinet(cabinet);
  const scene = new THREE.Scene().add(group);
  const camera = new THREE.PerspectiveCamera(30, 1.6, 0.5, 400);
  camera.position.set(0, 2, 3);
  camera.lookAt(0, 0.8, 0);
  camera.updateMatrixWorld();
  const host = fakeHost();
  const stage = { host, scene, camera, reducedMotion, cabinetMeshes: new Map([["G-01", group]]), renderer: { domElement: { style: {} } }, state: {} };
  const drawer = createDrawerView(stage, { models, reducedMotion: true });
  drawer.open(group, cabinet, "1");
  await settle();
  const taps = [];
  const insets = [];
  const refits = [];
  const control = createToolboxControl(stage, { models, onTap: (k) => taps.push(k), onDrawer: (i) => taps.push(i), setInset: (px) => insets.push(px), refit: (px, spot) => refits.push(spot ? [px, spot] : px) });
  let kept = new Map();
  const sync = (ids, extra = {}) => {
    const items = ids.map((id) => ({ key: "G-01|" + id, ref: { cabinetId: "G-01", toolId: id }, tool: tool(id), state: "separada" }));
    kept = packTrays(items, kept);
    control.sync({ view: "aberta", barPx: 60, items, spots: kept, tray: 0, latched: false, shake: null, ...extra });
  };
  const run = (s) => {
    for (let t = 0; t < s; t += 1 / 60) control.update(1 / 60);
  };
  const model = (id) => {
    let m = null;
    group.traverse((o) => o.userData.toolModel && o.userData.toolId === id && (m = o));
    return m;
  };
  const tags = () => scene.children.filter((o) => o.userData.boxTag && o.visible).map((o) => o.userData.boxTag);
  return { stage, host, cabinet, group, drawer, control, taps, insets, refits, sync, run, model, tags };
}

test("a separada some da gaveta com o selo, também depois de a gaveta ser refeita; devolvida, só volta ao pousar", async () => {
  const s = await setup();
  s.sync([]);
  s.run(0.5);
  s.sync(["1-01"]);
  await settle();
  s.run(0.1);
  assert.equal(s.model("1-01").visible, false);
  assert.equal(s.model("1-02").visible, true);
  assert.deepEqual(s.tags(), ["G-01|1-01"]);
  s.run(0.6);
  s.drawer.open(s.group, s.cabinet, "1", { instant: true });
  await settle();
  s.run(0.05);
  assert.equal(s.model("1-01").visible, false, "gaveta refeita");
  s.sync([]);
  s.run(0.1);
  assert.equal(s.model("1-01").visible, false, "ainda voltando");
  assert.deepEqual(s.tags(), []);
  s.run(0.6);
  assert.equal(s.model("1-01").visible, true);
});

test("com a caixa fechada as separadas continuam com o selo, e nada da caixa é desenhado", async () => {
  const s = await setup();
  s.sync(["1-01"], { view: "fechada" });
  s.run(0.1);
  assert.deepEqual(s.tags(), ["G-01|1-01"]);
  let draws = 0;
  s.control.render({ render: () => draws++, clearDepth() {} });
  assert.equal(draws, 0);
});

test("desenha por cima sem apagar o quadro e devolve o autoClear", async () => {
  const s = await setup();
  s.sync([]);
  s.run(0.5);
  const log = [];
  const renderer = { autoClear: true, clearDepth: () => log.push("depth"), render: () => log.push("render " + renderer.autoClear) };
  s.control.render(renderer);
  assert.deepEqual(log, ["depth", "render false"]);
  assert.equal(renderer.autoClear, true);
});

test("toque na caixa vai para ela e não chega à cena; fora dela, chega", async () => {
  const s = await setup({ reducedMotion: true });
  s.sync(["1-01"]);
  await settle();
  s.run(0.1);
  const p = s.control.view().slotPoint("G-01|1-01").clone().project(s.control.view().camera);
  const [x, y] = [((p.x + 1) / 2) * 1280, ((1 - p.y) / 2) * 800];
  const down = event(x, y);
  s.host.on.get("pointerdown")(down);
  assert.equal(down.stopped, true);
  s.host.on.get("pointerup")(event(x + 2, y));
  assert.deepEqual(s.taps, ["G-01|1-01"]);
  s.host.on.get("pointerdown")(event(x, y));
  s.host.on.get("pointerup")(event(x + 40, y));
  assert.equal(s.taps.length, 1, "arrastou: não é toque");
  const outside = event(640, 60);
  s.host.on.get("pointerdown")(outside);
  assert.equal(outside.stopped, false);
});

test("a gaveta sobe com a caixa à vista; na faixa, só o tamanho da barra; fechada, volta", async () => {
  const s = await setup({ reducedMotion: true });
  s.sync([]);
  s.run(0.05);
  assert.ok(s.insets.at(-1) > 200);
  s.sync([], { view: "faixa" });
  s.run(0.05);
  assert.equal(s.insets.at(-1), 60);
  s.sync([], { view: "fechada" });
  s.run(0.05);
  assert.equal(s.insets.at(-1), 0);
  assert.deepEqual(s.refits, [s.insets.reduce((a, b) => Math.max(a, b), 0), 60, 0], "a câmera se ajusta uma vez por mudança");
});

test("tela larga: a caixa fica ao lado; nada sobe, e a câmera recebe o vão livre até a caixa fechar", async () => {
  const s = await setup({ reducedMotion: true });
  const barArea = { x: 454, w: 860 };
  s.sync([], { barArea });
  s.run(0.05);
  const [[px, spot]] = s.refits;
  assert.equal(px, 0);
  assert.ok(spot.w > 400 && spot.x < 454, JSON.stringify(spot));
  assert.ok(s.insets.every((v) => v === 0));
  s.sync([], { barArea, view: "fechada", barPx: 0 });
  s.run(0.05);
  assert.deepEqual(s.refits.slice(1), [0]);
});

test("tremida: balança a ferramenta na gaveta e volta ao lugar", async () => {
  const s = await setup();
  s.sync([]);
  s.run(0.5);
  s.sync([], { shake: { ref: { cabinetId: "G-01", toolId: "1-02" }, n: 1 } });
  s.run(0.1);
  assert.notEqual(s.model("1-02").rotation.y, 0);
  s.run(0.6);
  assert.equal(s.model("1-02").rotation.y, 0);
});

test("descarte: tira os ouvintes, os selos e devolve as ferramentas escondidas", async () => {
  const s = await setup();
  s.sync(["1-01"]);
  s.run(0.1);
  s.control.dispose();
  assert.equal(s.host.on.size, 0);
  assert.deepEqual(s.tags(), []);
  assert.equal(s.model("1-01").visible, true);
});

test("caixa aberta: o duplo clique não chega à cena (a câmera não voa entre dois toques rápidos)", async () => {
  const s = await setup({ reducedMotion: true });
  const double = () => {
    const e = event(640, 60);
    s.host.on.get("dblclick")(e);
    return e.stopped;
  };
  s.sync([], { view: "fechada" });
  assert.equal(double(), false);
  s.sync([]);
  assert.equal(double(), true);
});
