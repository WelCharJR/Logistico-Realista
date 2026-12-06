import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { BOX_OPEN, createPescadorControl } from "./pescadorControl.js";
import { buildPescador } from "./buildPescador.js";
import { PESCADOR, emptyBox, emptyPescador } from "../../domain/pescador/pescador.js";
const PESCADOR_BOX_H = () => PESCADOR.boxH;

function setup({ reducedMotion = true } = {}) {
  const scene = new THREE.Scene();
  const p = emptyPescador("PE-01", "Linha");
  p.boxes[2] = emptyBox("3", 3);
  p.boxes[2].cells[1] = { id: "A2", name: "Arruela", code: "AN960" };
  const group = buildPescador(p);
  scene.add(group);
  const layoutRef = { current: { pescadores: [p] } };
  const stage = { scene, host: { clientWidth: 1400 }, pescadorMeshes: new Map([["PE-01", group]]), reducedMotion, state: {} };
  const flights = [];
  const control = createPescadorControl(stage, { focusRef: { current: (x, z, radius, angle, y = 0) => flights.push({ x, z, radius, angle, y }) }, rig: { view: () => ({ x: 0, z: 0, radius: 30, angle: 0.6 }) }, layoutRef, restoreDelay: 10 });
  const box = (id) => group.userData.boxes.find((b) => b.userData.drawerId === id);
  const doors = () => group.userData.doors.map((d) => Math.round(THREE.MathUtils.radToDeg(d.rotation.y)) + 0);
  const lidOf = (b, cellId) => {
    let lid = null;
    b.traverse((o) => o.userData.lidOf === cellId && (lid = o));
    return lid;
  };
  const labelsIn = (b) => {
    let n = 0;
    b.traverse((o) => o.isSprite && n++);
    return n;
  };
  const cellsIn = (b) => {
    const out = [];
    b.traverse((o) => o.userData.toolId && out.push(o.userData.toolId));
    return out;
  };
  return { stage, control, flights, box, cellsIn, labelsIn, layoutRef, doors, lidOf };
}

test("abrir a caixa 3: portas abrem, a caixa sai, caixinhas com tampinha e a câmera vai até ela", () => {
  const { stage, control, flights, box, cellsIn, doors, lidOf } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.update(1);
  const b = box("3");
  assert.equal(stage.state.boxOpen, true);
  assert.equal(flights.length, 1);
  assert.ok(Math.abs(b.position.z - (b.userData.closedZ + BOX_OPEN.slide)) < 1e-9);
  assert.deepEqual(doors(), [-BOX_OPEN.doorDeg, BOX_OPEN.doorDeg]);
  assert.ok(["A1", "A2", "A3", "B1", "B2", "B3"].every((c) => lidOf(b, c)), "cada caixinha com a própria tampa");
  assert.ok(Math.abs(lidOf(b, "A2").rotation.x) < 1e-9); // tampas fechadas até destacar
  assert.deepEqual(cellsIn(b), ["A1", "A2", "A3", "B1", "B2", "B3"]);
  assert.equal(cellsIn(box("1")).length, 10); // armário aberto: todas as caixas com caixinhas e vidro
  assert.ok(lidOf(box("1"), "A1"), "as outras caixas também têm as tampinhas");
});

test("fechar: volta, portas fecham, sem caixinhas e sem a marca de aberta", async () => {
  const { stage, control, box, cellsIn, doors } = setup();
  const empty = () => ["1", "3", "10"].every((id) => cellsIn(box(id)).length === 0);
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.update(1);
  control.sync(null);
  control.update(1);
  const b = box("3");
  assert.equal(stage.state.boxOpen, false);
  assert.deepEqual(doors(), [0, 0]);
  assert.ok(Math.abs(b.position.z - b.userData.closedZ) < 1e-9);
  assert.deepEqual(cellsIn(b), []);
  assert.equal(empty(), true, "portas fechadas: nenhuma caixa com caixinhas");
});

test("trocar de caixa fecha a anterior e as portas continuam abertas; armário que não existe não abre nada", () => {
  const { stage, control, box, cellsIn, labelsIn, doors, layoutRef } = setup();
  layoutRef.current.pescadores[0].boxes[4].cells[0] = { id: "A1", name: "Bucha", code: "" };
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.update(1);
  assert.deepEqual([labelsIn(box("3")), labelsIn(box("5"))], [1, 0], "só a caixa aberta mostra os nomes");
  control.sync({ pescadorId: "PE-01", boxId: "5" });
  assert.deepEqual(doors(), [-BOX_OPEN.doorDeg, BOX_OPEN.doorDeg]);
  control.update(1);
  assert.equal(cellsIn(box("3")).length, 6); // continua com as caixinhas (armário aberto)
  assert.equal(cellsIn(box("5")).length, 10);
  assert.deepEqual([labelsIn(box("3")), labelsIn(box("5"))], [0, 1], "os nomes vão para a nova caixa aberta");
  control.sync(null);
  control.sync({ pescadorId: "PE-99", boxId: "1" });
  assert.equal(stage.state.boxOpen, false);
});

test("destacar uma caixinha abre só a tampa dela", () => {
  const { control, box, lidOf } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  assert.equal(control.highlight("A2"), true);
  control.update(1);
  const lid = THREE.MathUtils.degToRad(BOX_OPEN.lidDeg);
  assert.ok(Math.abs(Math.abs(lidOf(box("3"), "A2").rotation.x) - lid) < 1e-9);
  assert.ok(Math.abs(lidOf(box("3"), "B1").rotation.x) < 1e-9);
  control.highlight("B1");
  control.update(1);
  assert.ok(Math.abs(lidOf(box("3"), "A2").rotation.x) < 1e-9);
  assert.equal(control.highlight("Z9"), false);
});

test("conteúdo da caixa aberta mudou: refaz as caixinhas sem mexer na câmera", () => {
  const { control, flights, box, cellsIn, layoutRef } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.update(1);
  const layout = layoutRef.current;
  layout.pescadores[0].boxes[2] = { id: "3", perSide: 4, cells: ["A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4"].map((id) => ({ id, name: "", code: "" })) };
  control.sync({ pescadorId: "PE-01", boxId: "3" }, { refresh: true });
  assert.equal(flights.length, 1);
  assert.equal(cellsIn(box("3")).length, 8);
  const b = box("3");
  assert.ok(Math.abs(b.position.z - (b.userData.closedZ + BOX_OPEN.slide)) < 1e-9);
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("fechar a caixa com o armário selecionado e depois desmarcar: a câmera volta e sai do modo de perto", async () => {
  const { stage, control, flights } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.sync(null, { stay: "PE-01" });
  assert.equal(stage.state.closeUp, true);
  control.sync(null);
  await wait(30);
  assert.deepEqual(flights.at(-1), { x: 0, z: 0, radius: 30, angle: 0.6, y: 0 });
  assert.equal(stage.state.closeUp, false);
});

test("gaveta aberta e então caixa do pescador (e o contrário): a câmera fica na nova, nenhuma das duas some", async () => {
  const { buildCabinet } = await import("./buildCabinet.js");
  const { createDrawerControl } = await import("./drawerControl.js");
  const { emptyCabinet } = await import("../../domain/tools/cabinet.js");
  const { stage, control, flights } = setup();
  const cabinet = emptyCabinet("G-01", "Ferramentas");
  const cg = buildCabinet(cabinet);
  stage.scene.add(cg);
  stage.cabinetMeshes = new Map([["G-01", cg]]);
  const layoutRef = { current: { cabinets: [cabinet] } };
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const models = { get: async () => new THREE.Mesh(geo, new THREE.MeshBasicMaterial()) };
  const drawer = createDrawerControl(stage, { focusRef: { current: (x, z, radius, angle, y = 0) => flights.push({ x, z, radius, angle, y }) }, rig: { view: () => ({ x: 9, z: 9, radius: 9, angle: 9 }) }, layoutRef, models, restoreDelay: 10 });
  drawer.sync({ cabinetId: "G-01", drawerId: "1" });
  control.sync({ pescadorId: "PE-01", boxId: "3" }); // busca escolheu uma caixinha: abre a caixa…
  drawer.sync(null, { stay: "PE-01" }); // …e o próximo render fecha a gaveta
  await wait(40);
  const atBox = flights.length;
  assert.equal(stage.state.boxOpen, true);
  assert.equal(stage.state.closeUp, true);
  control.sync(null); // fecha a caixa de vez: volta para a vista de antes da gaveta
  await wait(40);
  assert.ok(flights.length > atBox);
  assert.deepEqual(flights.at(-1), { x: 9, z: 9, radius: 9, angle: 9, y: 0 });
  assert.equal(stage.state.closeUp, false);
  // o contrário: caixa aberta e então uma gaveta
  control.sync({ pescadorId: "PE-01", boxId: "2" });
  drawer.sync({ cabinetId: "G-01", drawerId: "2" });
  control.sync(null, { stay: "G-01" });
  await wait(40);
  assert.equal(stage.state.boxOpen, false);
  assert.equal(stage.state.drawerOpen, true);
  assert.equal(stage.state.closeUp, true);
  drawer.dispose();
});

test("refresh sem mudança na caixa aberta (ex.: digitando o nome do armário) não refaz as caixinhas", () => {
  const { control, box, layoutRef } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  const meshes = () => {
    const out = [];
    box("3").traverse((o) => o.userData.toolId && out.push(o));
    return out;
  };
  const before = meshes();
  layoutRef.current.pescadores[0] = { ...layoutRef.current.pescadores[0], name: "Linha 3 B" };
  control.sync({ pescadorId: "PE-01", boxId: "3" }, { refresh: true });
  const same = () => meshes().length === before.length && meshes().every((m, i) => m === before[i]);
  assert.equal(same(), true);
  layoutRef.current.pescadores[0].boxes[2].cells[0] = { id: "A1", name: "Novo", code: "" };
  control.sync({ pescadorId: "PE-01", boxId: "3" }, { refresh: true });
  assert.equal(same(), false);
});

test("com animação: editar a caixinha destacada não fecha e reabre a tampa nem as portas", () => {
  const { control, box, lidOf, doors, layoutRef } = setup({ reducedMotion: false });
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.highlight("A2");
  control.update(1);
  layoutRef.current.pescadores[0].boxes[2].cells[1] = { id: "A2", name: "Arruela larga", code: "AN960" };
  control.sync({ pescadorId: "PE-01", boxId: "3" }, { refresh: true });
  control.highlight("A2"); // furniture.js destaca de novo depois do refresh
  const open = THREE.MathUtils.degToRad(BOX_OPEN.lidDeg);
  assert.ok(Math.abs(Math.abs(lidOf(box("3"), "A2").rotation.x) - open) < 1e-9, "tampa continua aberta");
  assert.deepEqual(doors(), [-BOX_OPEN.doorDeg, BOX_OPEN.doorDeg]);
  control.update(0.05);
  assert.ok(Math.abs(Math.abs(lidOf(box("3"), "A2").rotation.x) - open) < 1e-9);
});

test("com animação: trocar de caixa no mesmo armário não mexe nas portas", () => {
  const { control, doors } = setup({ reducedMotion: false });
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.update(1);
  control.sync({ pescadorId: "PE-01", boxId: "5" });
  control.update(0.05);
  assert.deepEqual(doors(), [-BOX_OPEN.doorDeg, BOX_OPEN.doorDeg]);
});

test("caixa embaixo de outras: as de cima da mesma pilha levantam, ela sai; fechar desce a pilha", () => {
  const { control, box } = setup();
  const y = (id) => box(id).position.y;
  const base = Object.fromEntries(["1", "3", "4", "5", "7", "9"].map((id) => [id, y(id)]));
  control.sync({ pescadorId: "PE-01", boxId: "3" }); // pilha da esquerda: 1, 3, 5, 7, 9
  control.update(2);
  for (const id of ["5", "7", "9"]) assert.ok(Math.abs(y(id) - (base[id] + BOX_OPEN.lift)) < 1e-9, "caixa " + id + " levantou");
  for (const id of ["1", "3", "4"]) assert.ok(Math.abs(y(id) - base[id]) < 1e-9, "caixa " + id + " ficou");
  assert.ok(Math.abs(box("3").position.z - (box("3").userData.closedZ + BOX_OPEN.slide)) < 1e-9);
  control.sync({ pescadorId: "PE-01", boxId: "4" }); // outra pilha: a da esquerda desce, nada sobe na direita acima da 4?
  control.update(2);
  for (const id of ["5", "7", "9"]) assert.ok(Math.abs(y(id) - base[id]) < 1e-9, "caixa " + id + " desceu");
  assert.ok(Math.abs(box("6").position.y - (box("6").userData.baseY + BOX_OPEN.lift)) < 1e-9);
  control.sync(null);
  control.update(2);
  assert.ok(Math.abs(box("6").position.y - box("6").userData.baseY) < 1e-9);
});

test("com animação: primeiro a pilha levanta, depois a caixa sai", () => {
  const { control, box } = setup({ reducedMotion: false });
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.update(BOX_OPEN.seconds * 0.5);
  assert.ok(box("5").position.y > box("5").userData.baseY, "a de cima já está subindo");
  assert.ok(Math.abs(box("3").position.z - box("3").userData.closedZ) < 1e-9, "a escolhida ainda não saiu");
  control.update(5);
  assert.ok(Math.abs(box("3").position.z - (box("3").userData.closedZ + BOX_OPEN.slide)) < 1e-9);
});

test("caixinhas com algo mostram o monte de peças dos kanbans; vazias não; fechar não descarta o que é compartilhado", () => {
  const { control, box } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "3" }); // A2 preenchida (Arruela / AN960)
  const piles = [];
  box("3").traverse((o) => o.userData.pileOf && piles.push(o));
  assert.deepEqual(piles.map((p) => p.userData.pileOf), ["A2"]);
  const pile = piles[0];
  const size = new THREE.Box3().setFromObject(pile).getSize(new THREE.Vector3());
  let cell = null;
  box("3").traverse((o) => o.userData.toolId === "A2" && (cell = o));
  const cellSize = new THREE.Box3().setFromObject(cell).getSize(new THREE.Vector3());
  assert.ok(size.x < cellSize.x && size.z < cellSize.z && size.y < PESCADOR_BOX_H(), "cabe na caixinha: " + JSON.stringify({ size, cellSize }));
  assert.equal(pile.raycast === THREE.Mesh.prototype.raycast, false, "o monte não pega clique");
  let disposed = false;
  pile.geometry.addEventListener("dispose", () => (disposed = true));
  control.sync(null);
  assert.equal(disposed, false);
});

test("vidros apoiados: a tampa fechada fica rente ao topo das paredes", () => {
  const { control, box, lidOf } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "1" });
  const b = box("1");
  const lid = lidOf(b, "A1");
  const plate = lid.children.find((c) => c.isMesh);
  plate.geometry.computeBoundingBox();
  const lidBottom = lid.position.y + plate.geometry.boundingBox.min.y;
  let wallTop = -Infinity;
  for (const o of b.children) if (o.isMesh && !o.userData.toolId && !o.userData.pileOf) (o.geometry.computeBoundingBox(), (wallTop = Math.max(wallTop, o.position.y + o.geometry.boundingBox.max.y)));
  assert.ok(Math.abs(lidBottom - wallTop) < 0.002, `fundo do vidro ${lidBottom.toFixed(4)} x topo da parede ${wallTop.toFixed(4)}`);
});
