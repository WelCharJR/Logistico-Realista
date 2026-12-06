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
  // duas caixas por prateleira: 1 e 2 embaixo (esquerda, direita), 3 e 4 na de cima...
  assert.ok(boxes.every((b, i) => (i % 2 ? b.position.x > 0 && Math.abs(b.position.y - boxes[i - 1].position.y) < 1e-9 : b.position.x < 0 && (i === 0 || b.position.y > boxes[i - 1].position.y))));
  assert.ok(boxes.every((b) => b.userData.rows.A > b.userData.rows.B)); // A na frente (+z), B atrás
  assert.ok(Math.abs(g.userData.height - pescadorHeight(10)) < 1e-9);
  assert.deepEqual([g.position.x, g.position.z], [2, 3]);
  assert.ok(Math.abs(g.rotation.y - Math.PI / 2) < 1e-9);
  let cells = 0;
  g.traverse((o) => o.userData.toolId && cells++);
  assert.equal(cells, 0);
});

test("medidas do armário real (0,90 × 0,45), duas caixas de 9 cm por prateleira", () => {
  assert.deepEqual([PESCADOR.w, PESCADOR.d, PESCADOR.boxH, PESCADOR.perLevel], [0.9, 0.45, 0.09, 2]);
  const g = build();
  const [a, b] = g.userData.boxes;
  const width = (box) => new THREE.Box3().setFromObject(box).getSize(new THREE.Vector3()).x;
  assert.ok(width(a) < PESCADOR.w / 2, "cada caixa cabe em meia prateleira");
  assert.ok(a.position.x + width(a) / 2 < b.position.x - width(b) / 2, "as duas não se encostam");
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

test("empilhadas sem prateleira: cada caixa encosta na de baixo da mesma pilha", () => {
  const g = build();
  const boxes = g.userData.boxes;
  for (let i = 2; i < boxes.length; i++) {
    const gap = boxes[i].userData.baseY - boxes[i - 2].userData.baseY - PESCADOR.boxH;
    assert.ok(gap >= 0 && gap <= 0.004, "caixa " + boxes[i].userData.drawerId + " em cima da " + boxes[i - 2].userData.drawerId);
  }
  const top = boxes.at(-1);
  assert.ok(top.userData.baseY + PESCADOR.boxH / 2 + PESCADOR.headroom <= g.userData.height - PESCADOR.top + 1e-9, "a pilha tem espaço para levantar");
});

test("caixa pescador: paredes, espinha e divisórias até a tampa (os vidros se apoiam nelas)", async () => {
  const { BOX } = await import("./buildPescador.js");
  const g = build();
  const box = g.userData.boxes[0];
  const top = PESCADOR.boxH / 2; // topo da caixa, no espaço dela
  const tops = [];
  box.traverse((o) => o.isMesh && (o.geometry.computeBoundingBox(), tops.push(o.position.y + o.geometry.boundingBox.max.y)));
  const highest = Math.max(...tops);
  assert.ok(top - highest < 0.012, "as paredes chegam perto do topo (onde ficam os vidros): " + highest);
  assert.equal(box.userData.dividers, 2 * (5 - 1), "uma divisória entre caixinhas vizinhas, nas duas fileiras");
  assert.ok(BOX.rim > PESCADOR.boxH * 0.8);
});

test("cada caixa tem o número na frente (a parede virada para fora do armário)", async () => {
  const { BOX } = await import("./buildPescador.js");
  const g = build();
  for (const box of g.userData.boxes) {
    const plate = box.children.find((c) => c.userData.numberOf);
    assert.ok(plate, "caixa " + box.userData.drawerId + " sem número");
    assert.equal(plate.userData.numberOf, box.userData.drawerId);
    assert.ok(plate.position.z > BOX.d / 2, "na face da frente");
    assert.ok(Math.abs(plate.rotation.y) < 1e-9, "virado para fora (+z)");
  }
});
