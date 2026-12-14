import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { addCabinet, addTool, checkOut } from "../../domain/tools/cabinetEdits.js";
import { buildBoard, loadBoardModels, resetBoardModels } from "./buildBoard.js";
import { fillBoard } from "./boardTools.js";
import { createBoardView } from "./boardView.js";
import { normalizeTool } from "../tools/toolFit.js";

// modelo de ferramenta de teste: uma barra (já normalizada como sai de toolModels)
const models = { get: () => Promise.resolve(normalizeTool(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.06), new THREE.MeshStandardMaterial()))) };

function board() {
  let { layout } = addCabinet({ cabinets: [] }, "", 0, 0, "quadro");
  for (const code of ["T1", "T2"]) layout = addTool(layout, "Q-01", "quadro", { type: "torquimetro", code }).layout;
  layout = addTool(layout, "Q-01", "prateleira", { type: "caixa-estampos", code: "CX" }).layout;
  return layout;
}

test("quadro na cena: duas áreas clicáveis (drawerId), sombra, ganchos e a ferramenta pendurada em cada lugar", async () => {
  resetBoardModels();
  loadBoardModels({ load: () => Promise.reject(new Error("404")) }); // sem os arquivos: o desenho em código
  const layout = board();
  const g = buildBoard(layout.cabinets[0]);
  assert.equal(g.userData.model, "quadro");
  assert.deepEqual(g.userData.drawers.map((a) => a.userData.drawerId), ["quadro", "prateleira"]);
  assert.ok(await fillBoard(g, layout.cabinets[0], models));
  const face = g.userData.drawers[0].getObjectByName("conteudo");
  const forTool = (id) => face.children.filter((o) => o.userData.toolId === id);
  const parts = forTool(layout.cabinets[0].drawers[0].tools[0].id);
  assert.equal(parts.filter((o) => o.userData.toolModel).length, 1); // a ferramenta
  assert.ok(parts.filter((o) => !o.userData.toolModel).length >= 3); // sombra + 2 ganchos (ou 3)
  // a ferramenta fica na frente do quadro (z > 0), deitada contra ele
  const pivot = parts.find((o) => o.userData.toolModel);
  assert.ok(pivot.position.z > 0);
  const box = new THREE.Box3().setFromObject(pivot);
  assert.ok(box.min.z >= 0);
  // na prateleira a caixa de estampos fica deitada
  const shelf = g.userData.drawers[1].getObjectByName("conteudo");
  assert.ok(shelf.children.some((o) => o.userData.toolModel));
});

test("quadro na cena: a ferramenta fora deixa só a sombra e os ganchos; refazer troca o conteúdo", async () => {
  resetBoardModels();
  loadBoardModels({ load: () => Promise.reject(new Error("404")) }); // sem os arquivos: o desenho em código
  let layout = board();
  const g = buildBoard(layout.cabinets[0]);
  await fillBoard(g, layout.cabinets[0], models);
  const id = layout.cabinets[0].drawers[0].tools[0].id;
  layout = checkOut(layout, "Q-01", id, "Wel");
  await fillBoard(g, layout.cabinets[0], models);
  const face = g.userData.drawers[0];
  assert.equal(face.children.filter((o) => o.name === "conteudo").length, 1);
  const parts = face.getObjectByName("conteudo").children.filter((o) => o.userData.toolId === id);
  assert.equal(parts.some((o) => o.userData.toolModel), false);
  assert.ok(parts.length >= 3);
});

test("quadro aberto: escolhe pelo raio, marca a escolhida e afasta a ferramenta sob o mouse do quadro", async () => {
  resetBoardModels();
  loadBoardModels({ load: () => Promise.reject(new Error("404")) }); // sem os arquivos: o desenho em código
  const layout = board();
  const cab = layout.cabinets[0];
  const g = buildBoard(cab);
  await fillBoard(g, cab, models);
  const stage = { state: {} };
  const view = createBoardView(stage, { reducedMotion: true });
  view.open(g, cab, "quadro");
  assert.equal(stage.state.drawerOpen, true);
  const id = cab.drawers[0].tools[0].id;
  const pivot = g.userData.drawers[0].getObjectByName("conteudo").children.find((o) => o.userData.toolModel && o.userData.toolId === id);
  g.updateMatrixWorld(true);
  const target = new THREE.Box3().setFromObject(pivot).getCenter(new THREE.Vector3());
  const ray = new THREE.Raycaster(target.clone().add(new THREE.Vector3(0, 0, 2)), new THREE.Vector3(0, 0, -1));
  assert.equal(view.pick(ray), id);
  view.highlight(id);
  view.hover(id);
  view.update(0.016);
  assert.ok(pivot.position.z > pivot.userData.base.z);
  view.close();
  assert.equal(stage.state.drawerOpen, false);
  assert.equal(pivot.position.z, pivot.userData.base.z);
});

test("quadro aberto: arrastar leva a ferramenta (com sombra e ganchos) junto com o mouse e devolve o lugar novo", async () => {
  resetBoardModels();
  loadBoardModels({ load: () => Promise.reject(new Error("404")) });
  const layout = board();
  const cab = layout.cabinets[0];
  const g = buildBoard(cab);
  await fillBoard(g, cab, models);
  const view = createBoardView({ state: {} }, { reducedMotion: true });
  view.open(g, cab, "quadro");
  g.updateMatrixWorld(true);
  const id = cab.drawers[0].tools[0].id;
  const parts = g.userData.drawers[0].getObjectByName("conteudo").children.filter((o) => o.userData.toolId === id);
  const pivot = parts.find((o) => o.userData.toolModel);
  const from = new THREE.Box3().setFromObject(pivot).getCenter(new THREE.Vector3());
  const ray = (p) => new THREE.Raycaster(p.clone().add(new THREE.Vector3(0, 0, 2)), new THREE.Vector3(0, 0, -1));
  const starts = parts.map((p) => p.position.clone());
  assert.equal(view.grab(ray(from)), true);
  view.dragTo(ray(from.clone().add(new THREE.Vector3(0.1, -0.3, 0)))); // 10 cm para a direita, ~30 cm para baixo
  parts.forEach((p, i) => assert.ok(p.position.x - starts[i].x > 0.09 && starts[i].y - p.position.y > 0.25));
  const r = view.release();
  assert.equal(r.toolId, id);
  assert.equal(r.ok, true);
  const { boardSpots } = await import("../../domain/tools/drawerLayout.js");
  const was = boardSpots(cab.drawers[0]).spots.find((s) => s.toolId === id);
  assert.ok(r.at.z - was.z > 0.25 && r.at.x - was.x > 0.09); // mais para baixo e para a direita no quadro
  // soltar sem mexer: nada
  g.updateMatrixWorld(true);
  assert.equal(view.grab(ray(from.clone().add(new THREE.Vector3(0.1, -0.3, 0)))), true);
  assert.equal(view.release(), null);
});

test("quadro aberto: a ferramenta arrastada balança presa pelo alto, assenta, e volta reta ao fechar", async () => {
  resetBoardModels();
  loadBoardModels({ load: () => Promise.reject(new Error("404")) });
  const cab = board().cabinets[0];
  const g = buildBoard(cab);
  await fillBoard(g, cab, models);
  const view = createBoardView({ state: {} });
  view.open(g, cab, "quadro");
  g.updateMatrixWorld(true);
  const id = cab.drawers[0].tools[0].id;
  const pivot = g.userData.drawers[0].getObjectByName("conteudo").children.find((o) => o.userData.toolModel && o.userData.toolId === id);
  const from = new THREE.Box3().setFromObject(pivot).getCenter(new THREE.Vector3());
  const ray = (p) => new THREE.Raycaster(p.clone().add(new THREE.Vector3(0, 0, 2)), new THREE.Vector3(0, 0, -1));
  view.update(0.016);
  assert.equal(pivot.rotation.z, 0); // parada: reta
  assert.equal(view.grab(ray(from)), true);
  let min = 0;
  for (let i = 1; i <= 15; i++) {
    view.dragTo(ray(from.clone().add(new THREE.Vector3(0.01 * i, 0, 0)))); // 15 cm para a direita
    view.update(0.016);
    min = Math.min(min, pivot.rotation.z);
  }
  assert.ok(min < -0.03, `ficou para trás: ${min}`);
  assert.ok(Math.abs(pivot.position.x - pivot.userData.base.x) > 0.001); // gira em volta do ponto de cima
  view.cancel();
  for (let i = 0; i < 400; i++) view.update(0.016);
  assert.ok(Math.abs(pivot.rotation.z) < 0.003);
  view.close();
  assert.equal(pivot.rotation.z, 0);
  assert.ok(pivot.position.equals(pivot.userData.base));
});

test("quadro aberto: com movimento reduzido nada balança", async () => {
  resetBoardModels();
  loadBoardModels({ load: () => Promise.reject(new Error("404")) });
  const cab = board().cabinets[0];
  const g = buildBoard(cab);
  await fillBoard(g, cab, models);
  const view = createBoardView({ state: {} }, { reducedMotion: true });
  view.open(g, cab, "quadro");
  const id = cab.drawers[0].tools[0].id;
  view.hover(id);
  for (let i = 0; i < 30; i++) view.update(0.016);
  const pivots = g.userData.drawers[0].getObjectByName("conteudo").children.filter((o) => o.userData.toolModel);
  assert.ok(pivots.every((p) => p.rotation.z === 0));
});
