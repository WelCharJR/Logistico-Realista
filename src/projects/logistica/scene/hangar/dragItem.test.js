import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createItemDrag } from "./dragItem.js";
import { emptyBrocario } from "../../domain/tools/brocario.js";
import { emptyPescador } from "../../domain/pescador/pescador.js";

function setup() {
  let layout = { kanbans: [], cabinets: [], areas: [], paths: [], rooms: [], pescadores: [emptyPescador("PE-01", "P", 5, 5)], brocarios: [emptyBrocario("BRO-01", "B", 0, 0)] };
  const bro = new THREE.Group();
  bro.userData = { id: "BRO-01", kind: "brocario", on: null };
  const pe = new THREE.Group();
  pe.position.set(5, 0, 5);
  pe.userData = { id: "PE-01", kind: "pescador", height: 1.1 };
  const stage = { kanbanMeshes: new Map(), cabinetMeshes: new Map(), pescadorMeshes: new Map([["PE-01", pe]]), brocarioMeshes: new Map([["BRO-01", bro]]), dragFx: { show() {}, hide() {} }, lifts: new Map(), reducedMotion: true };
  const controls = {};
  const notices = [];
  const layoutRef = { get current() { return layout; } };
  const drag = createItemDrag(stage, controls, { layoutRef, setLayout: (fn) => (layout = fn(layout)), setNotice: (t) => notices.push(t) });
  return { drag, bro, notices, get layout() { return layout; } };
}

test("arrastar o brocário para cima do pescador: sobe para o tampo e fica preso ao armário", () => {
  const t = setup();
  t.drag.begin(t.bro);
  t.drag.move({ x: 5.1, z: 5 });
  assert.equal(t.bro.position.y, 1.1);
  assert.equal(t.bro.position.x, 5);
  t.drag.drop();
  assert.equal(t.layout.brocarios[0].on, "PE-01");
  t.bro.userData.on = "PE-01";
  t.drag.begin(t.bro);
  t.drag.move({ x: -3, z: -3 }); // chão livre
  assert.equal(t.bro.position.y, 0);
  t.drag.drop();
  assert.equal(t.layout.brocarios[0].on, null);
  assert.equal(t.layout.brocarios[0].x, -3);
});
