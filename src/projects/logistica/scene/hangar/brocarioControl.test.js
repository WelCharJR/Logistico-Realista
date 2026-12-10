import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createBrocarioControl } from "./brocarioControl.js";
import { createDrawerControl } from "./drawerControl.js";
import { createPescadorControl } from "./pescadorControl.js";
import { buildBrocario } from "./buildBrocario.js";
import { emptyBrocario } from "../../domain/tools/brocario.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function setup() {
  const scene = new THREE.Scene();
  const bro = emptyBrocario("BRO-01", "Brocas", 2, 3);
  const group = buildBrocario(bro);
  scene.add(group);
  const layoutRef = { current: { cabinets: [], pescadores: [], brocarios: [bro] } };
  const stage = { scene, host: { clientWidth: 1400 }, brocarioMeshes: new Map([["BRO-01", group]]), cabinetMeshes: new Map(), pescadorMeshes: new Map(), reducedMotion: true, state: {} };
  const flights = [];
  const focusRef = { current: (x, z, radius, angle, y = 0) => flights.push({ x, z, radius, angle, y }) };
  const rig = { view: () => ({ x: 40, z: 40, radius: 90, angle: 0.6 }) };
  const brocario = createBrocarioControl(stage, { focusRef, rig, restoreDelay: 20 });
  const drawer = createDrawerControl(stage, { focusRef, rig, layoutRef, models: { get: async () => null }, restoreDelay: 20 });
  const pescador = createPescadorControl(stage, { focusRef, rig, layoutRef, restoreDelay: 20 });
  return { stage, flights, brocario, drawer, pescador };
}

// Bug do Wel: selecionar o brocário levava a câmera até ele e, logo depois, de volta à vista de
// antes — a gaveta e o pescador (sem nada aberto) viam a vista guardada e "voltavam" com ela.
test("com o brocário selecionado, a gaveta e o pescador não devolvem a câmera", async () => {
  const { flights, brocario, drawer, pescador } = setup();
  brocario.sync("BRO-01");
  drawer.sync(null, { stay: "BRO-01" });
  pescador.sync(null, { stay: "BRO-01" });
  await wait(60);
  assert.equal(flights.length, 1, JSON.stringify(flights));
  assert.ok(Math.abs(flights[0].x - 2) < 0.5 && Math.abs(flights[0].z - 3) < 0.5);
});

test("ao sair do brocário, a vista de antes volta uma vez", async () => {
  const { flights, brocario, drawer, pescador } = setup();
  brocario.sync("BRO-01");
  brocario.sync(null);
  drawer.sync(null, { stay: null });
  pescador.sync(null, { stay: null });
  await wait(60);
  const back = flights.filter((f) => f.x === 40 && f.z === 40);
  assert.equal(back.length, 1, JSON.stringify(flights));
});

// Revisão final: pôr o brocário aberto em cima do pescador (ou tirar) muda o lugar dele; a câmera vai junto.
test("brocário aberto mudou de lugar (subiu no pescador): a câmera vai atrás; duplo clique reaproxima", async () => {
  const { stage, flights, brocario } = setup();
  brocario.sync("BRO-01", "chão");
  const g = stage.brocarioMeshes.get("BRO-01");
  g.position.set(8, 1.1, 9);
  brocario.sync("BRO-01", "chão"); // mesmo lugar: nada
  await wait(30);
  assert.equal(flights.length, 1);
  brocario.sync("BRO-01", "PE-01");
  await wait(30);
  assert.equal(flights.length, 2);
  assert.ok(Math.abs(flights[1].x - 8) < 0.6 && flights[1].y > 1.1);
  brocario.refocus();
  assert.equal(flights.length, 3);
});
