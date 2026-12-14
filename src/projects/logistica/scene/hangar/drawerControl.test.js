import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createDrawerControl } from "./drawerControl.js";
import { buildCabinet } from "./buildCabinet.js";
import { emptyCabinet } from "../../domain/tools/cabinet.js";
import { buildStampCase } from "../tools/stampCase.js";

const settle = () => new Promise((r) => setTimeout(r, 30));
const tool = (id, extra = {}) => ({ id, type: "chave-mandril", size: "unica", code: "FER-" + id, name: "Chave", out: null, ...extra });

function setup() {
  const scene = new THREE.Scene();
  const cabinet = emptyCabinet("G-01", "Linha 3");
  cabinet.drawers[0].tools = [tool("1-01"), tool("1-02"), tool("1-03", { type: "lixadeira" })];
  const group = buildCabinet(cabinet);
  scene.add(group);
  const layoutRef = { current: { cabinets: [cabinet] } };
  const stage = { scene, host: { clientWidth: 1400 }, cabinetMeshes: new Map([["G-01", group]]), reducedMotion: true, state: {} };
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const models = { get: async (type) => (type === "caixa-estampos" ? buildStampCase() : new THREE.Mesh(geo, new THREE.MeshBasicMaterial())) };
  const flights = [];
  const control = createDrawerControl(stage, { focusRef: { current: (x, z, radius, angle, y = 0) => flights.push({ x, z, radius, angle, y }) }, rig: { view: () => ({ x: 0, z: 0, radius: 30, angle: 0.6 }) }, layoutRef, models, restoreDelay: 40 });
  const placed = () => {
    const out = [];
    group.userData.drawers[0].traverse((o) => o.userData.toolModel && out.push(o));
    return out;
  };
  const labels = () => {
    const out = [];
    group.userData.drawers[0].traverse((o) => o.isSprite && out.push(o));
    return out.length;
  };
  return { cabinet, layoutRef, control, placed, labels, flights };
}

// Revisão final: digitar no código ou no nome não pode refazer a gaveta (as ferramentas piscavam).
test("editar código ou nome não refaz a gaveta; mudar o que aparece em 3D refaz", async () => {
  const { cabinet, layoutRef, control, placed } = setup();
  control.sync({ cabinetId: "G-01", drawerId: "1" });
  await settle();
  const first = placed();
  assert.equal(first.length, 3);
  const renamed = structuredClone(cabinet);
  renamed.drawers[0].tools[0].code = "FER-9999";
  layoutRef.current = { cabinets: [renamed] };
  control.sync({ cabinetId: "G-01", drawerId: "1" }, { refresh: true });
  await settle();
  const again = placed();
  assert.ok(again.length === first.length && again.every((o, i) => o === first[i]), "mesmos objetos: nada foi refeito");
  const out = structuredClone(renamed);
  out.drawers[0].tools[1].out = { who: "Ana", since: "2026-12-01T00:00:00Z" };
  layoutRef.current = { cabinets: [out] };
  control.sync({ cabinetId: "G-01", drawerId: "1" }, { refresh: true });
  await settle();
  assert.equal(placed().length, 2, "a que saiu some da espuma");
});

test("ferramenta de tipo desconhecido mostra o código em cima da caixa genérica", async () => {
  const { control, labels } = setup();
  control.sync({ cabinetId: "G-01", drawerId: "1" });
  await settle();
  assert.equal(labels(), 1);
});

// Wel: "quando clica em outra gaveta, a câmera sobe para a posição original do hangar e volta".
test("trocar de gaveta (mesmo fechando antes) não volta a câmera para a vista do hangar", async () => {
  const { control, flights } = setup();
  control.sync({ cabinetId: "G-01", drawerId: "1" });
  control.sync(null, { stay: "G-01" }); // "Gavetas" no cartão: o gaveteiro continua selecionado
  control.sync({ cabinetId: "G-01", drawerId: "6" });
  control.sync(null); // clique noutro gaveteiro: fecha e logo abre outra gaveta
  control.sync({ cabinetId: "G-01", drawerId: "2" });
  await settle();
  await new Promise((r) => setTimeout(r, 80));
  assert.ok(flights.every((f) => f.radius < 5), "nenhum voo para a vista do hangar: " + JSON.stringify(flights.map((f) => f.radius)));
  control.sync(null);
  await new Promise((r) => setTimeout(r, 80));
  assert.deepEqual(flights.at(-1), { x: 0, z: 0, radius: 30, angle: 0.6, y: 0 }, "fechou de vez: volta para onde estava antes da 1ª gaveta");
});

// Wel: "de vez em quando a câmera ainda sobe" — clique demorado numa gaveta de outro gaveteiro:
// ao apertar o botão o gaveteiro selecionado muda e a gaveta aberta fecha antes de soltar.
test("fechar porque outro gaveteiro foi selecionado não volta para a vista do hangar", async () => {
  const { control, flights, layoutRef } = setup();
  layoutRef.current = { cabinets: [...layoutRef.current.cabinets, { ...emptyCabinet("G-02", "B", 3, 0) }] };
  control.sync({ cabinetId: "G-01", drawerId: "1" });
  control.sync(null, { stay: "G-02" });
  await new Promise((r) => setTimeout(r, 120)); // bem mais que a espera da volta
  assert.ok(flights.every((f) => f.radius < 5), JSON.stringify(flights.map((f) => f.radius)));
  assert.ok(Math.abs(flights.at(-1).x - 3) < 0.01, "de frente para o G-02");
});

test("câmera de perto (gaveta aberta ou de frente para o gaveteiro) até voltar à vista do hangar", async () => {
  const scene = new THREE.Scene();
  const cabinet = emptyCabinet("G-01", "A");
  const group = buildCabinet(cabinet);
  scene.add(group);
  const stage = { scene, host: { clientWidth: 1400 }, cabinetMeshes: new Map([["G-01", group]]), reducedMotion: true, state: {} };
  const control = createDrawerControl(stage, { focusRef: { current: () => {} }, rig: { view: () => ({ x: 0, z: 0, radius: 30, angle: 0 }) }, layoutRef: { current: { cabinets: [cabinet] } }, models: { get: async () => new THREE.Group() }, restoreDelay: 20 });
  assert.ok(!stage.state.closeUp);
  control.sync({ cabinetId: "G-01", drawerId: "1" });
  assert.equal(stage.state.closeUp, true);
  control.sync(null, { stay: "G-01" });
  assert.equal(stage.state.closeUp, true, "de frente para o gaveteiro");
  control.sync(null);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(stage.state.closeUp, false);
});

test("caixa de estampos escolhida: a câmera chega perto dela e volta para a gaveta ao escolher outra", async () => {
  const { cabinet, control, flights } = setup();
  cabinet.drawers[0].tools.push(tool("1-04", { type: "caixa-estampos" }));
  control.sync({ cabinetId: "G-01", drawerId: "1" });
  const drawerFlight = flights.at(-1);
  control.highlight("1-04");
  for (let i = 0; i < 40 && flights.length === 1; i++) {
    await settle();
    control.update(1 / 60);
  }
  const near = flights.at(-1);
  assert.equal(flights.length, 2, "voou até a caixa uma vez");
  assert.ok(near.radius < drawerFlight.radius, "mais perto que a vista da gaveta");
  assert.equal(near.angle, drawerFlight.angle, "de frente, como a gaveta");
  control.update(1 / 60);
  assert.equal(flights.length, 2, "não voa de novo a cada quadro");
  control.highlight("1-01");
  assert.deepEqual(flights.at(-1), drawerFlight, "outra ferramenta: volta a ver a gaveta inteira");
});
