import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildPescador } from "./buildPescador.js";
import { PESCADOR, emptyPescador, pescadorHeight } from "../../domain/pescador/pescador.js";

const build = (extra = {}) => buildPescador({ ...emptyPescador("PE-01", "Linha"), ...extra });

test("armário: duas portas, caixas de baixo para cima, sem caixinhas antes de abrir", () => {
  const g = build({ x: 2, z: 3, rotation: 90 });
  assert.deepEqual([g.userData.id, g.userData.kind], ["PE-01", "pescador"]);
  assert.equal(g.userData.doors.length, 2);
  const boxes = g.userData.boxes;
  assert.deepEqual(boxes.map((b) => b.userData.drawerId), ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
  assert.ok(boxes.every((b, i) => i === 0 || b.position.y > boxes[i - 1].position.y));
  assert.ok(boxes.every((b) => b.userData.rows.A > b.userData.rows.B)); // A na frente (+z), B atrás
  assert.ok(Math.abs(g.userData.height - pescadorHeight(10)) < 1e-9);
  assert.deepEqual([g.position.x, g.position.z], [2, 3]);
  assert.ok(Math.abs(g.rotation.y - Math.PI / 2) < 1e-9);
  let cells = 0;
  g.traverse((o) => o.userData.toolId && cells++);
  assert.equal(cells, 0);
});

test("medidas do armário real (0,90 × 0,45, caixas de 6 cm)", () => {
  assert.deepEqual([PESCADOR.w, PESCADOR.d, PESCADOR.boxH], [0.9, 0.45, 0.06]);
});

test("portas fechadas: um raio de frente acerta a porta, não a caixa de trás", () => {
  const g = build();
  g.updateMatrixWorld(true);
  const y = g.userData.boxes[4].position.y;
  const ray = new THREE.Raycaster(new THREE.Vector3(0.2, y, 2), new THREE.Vector3(0, 0, -1));
  const first = ray.intersectObject(g, true)[0]?.object;
  let o = first;
  let door = false;
  while (o && o !== g) {
    if (o.userData.door) door = true;
    assert.equal(o.userData.drawerId, undefined);
    o = o.parent;
  }
  assert.equal(door, true);
});

test("portas fechadas cobrem o meio (sem fresta) e a pilha cabe embaixo do tampo", () => {
  const g = build();
  g.updateMatrixWorld(true);
  for (const b of [g.userData.boxes[2], g.userData.boxes[9]]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(0, b.position.y, 2), new THREE.Vector3(0, 0, -1));
    let o = ray.intersectObject(g, true)[0]?.object;
    let door = false;
    while (o && o !== g) (door ||= !!o.userData.door), (o = o.parent);
    assert.equal(door, true, "o meio das portas é porta");
  }
  const top = g.userData.boxes.at(-1);
  assert.ok(top.position.y + PESCADOR.boxH / 2 <= g.userData.height - PESCADOR.top + 1e-9, "a caixa de cima não entra no tampo");
});
