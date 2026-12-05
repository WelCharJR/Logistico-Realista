import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { BOX_OPEN, createPescadorControl } from "./pescadorControl.js";
import { buildPescador } from "./buildPescador.js";
import { emptyBox, emptyPescador } from "../../domain/pescador/pescador.js";

function setup() {
  const scene = new THREE.Scene();
  const p = emptyPescador("PE-01", "Linha");
  p.boxes[2] = emptyBox("3", 3);
  p.boxes[2].cells[1] = { id: "A2", name: "Arruela", code: "AN960" };
  const group = buildPescador(p);
  scene.add(group);
  const layoutRef = { current: { pescadores: [p] } };
  const stage = { scene, host: { clientWidth: 1400 }, pescadorMeshes: new Map([["PE-01", group]]), reducedMotion: true, state: {} };
  const flights = [];
  const control = createPescadorControl(stage, { focusRef: { current: (x, z, radius, angle, y = 0) => flights.push({ x, z, radius, angle, y }) }, rig: { view: () => ({ x: 0, z: 0, radius: 30, angle: 0.6 }) }, layoutRef, restoreDelay: 10 });
  const box = (id) => group.userData.boxes.find((b) => b.userData.drawerId === id);
  const cellsIn = (b) => {
    const out = [];
    b.traverse((o) => o.userData.toolId && out.push(o.userData.toolId));
    return out;
  };
  return { stage, control, flights, box, cellsIn, layoutRef };
}

test("abrir a caixa 3: sai, abre a tampa, mostra as caixinhas e leva a câmera", () => {
  const { stage, control, flights, box, cellsIn } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.update(1);
  const b = box("3");
  assert.equal(stage.state.drawerOpen, true);
  assert.equal(flights.length, 1);
  assert.ok(Math.abs(b.position.z - (b.userData.closedZ + BOX_OPEN.slide)) < 1e-9);
  assert.ok(Math.abs(b.userData.lid.rotation.x + THREE.MathUtils.degToRad(BOX_OPEN.lidDeg)) < 1e-9);
  assert.deepEqual(cellsIn(b), ["A1", "A2", "A3", "B1", "B2", "B3"]);
  assert.deepEqual(cellsIn(box("1")), []);
});

test("fechar: volta, sem caixinhas e sem a marca de aberta", async () => {
  const { stage, control, box, cellsIn } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.update(1);
  control.sync(null);
  control.update(1);
  const b = box("3");
  assert.equal(stage.state.drawerOpen, false);
  assert.ok(Math.abs(b.position.z - b.userData.closedZ) < 1e-9);
  assert.deepEqual(cellsIn(b), []);
});

test("trocar de caixa fecha a anterior; armário que não existe não abre nada", () => {
  const { stage, control, box, cellsIn } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.sync({ pescadorId: "PE-01", boxId: "5" });
  control.update(1);
  assert.deepEqual(cellsIn(box("3")), []);
  assert.equal(cellsIn(box("5")).length, 10);
  control.sync(null);
  control.sync({ pescadorId: "PE-99", boxId: "1" });
  assert.equal(stage.state.drawerOpen, false);
});

test("destacar uma caixinha da caixa aberta", () => {
  const { control } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  assert.equal(control.highlight("A2"), true);
  assert.equal(control.highlight("Z9"), false);
});

test("conteúdo da caixa aberta mudou: refaz as caixinhas sem mexer na câmera", () => {
  const { control, flights, box, cellsIn, layoutRef } = setup();
  control.sync({ pescadorId: "PE-01", boxId: "3" });
  control.update(1);
  const layout = layoutRef.current;
  layout.pescadores[0].boxes[2] = { id: "3", sides: 2, perSide: 4, cells: ["A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4"].map((id) => ({ id, name: "", code: "" })) };
  control.sync({ pescadorId: "PE-01", boxId: "3" }, { refresh: true });
  assert.equal(flights.length, 1);
  assert.equal(cellsIn(box("3")).length, 8);
  const b = box("3");
  assert.ok(Math.abs(b.position.z - (b.userData.closedZ + 0.35)) < 1e-9);
});
