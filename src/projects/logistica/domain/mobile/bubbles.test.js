import test from "node:test";
import assert from "node:assert/strict";
import { actionsFor, bubbleAt } from "./bubbles.js";

test("ações de cada objeto, com as de edição só em Editar", () => {
  assert.deepEqual(actionsFor("kanban", false), ["Ver conteúdo", "Ir até"]);
  assert.deepEqual(actionsFor("kanban", true), ["Ver conteúdo", "Ir até", "Mover", "Apagar"]);
  assert.deepEqual(actionsFor("cabinet", true), ["Ver ferramentas", "Ir até", "Mover", "Apagar"]);
  assert.deepEqual(actionsFor("cabinet", false), ["Ver ferramentas", "Ir até"]);
  assert.deepEqual(actionsFor("area", false), ["Ir até"]);
  assert.deepEqual(actionsFor("area", true), ["Ir até", "Mover", "Editar", "Apagar"]);
  assert.deepEqual(actionsFor("path", false), []);
  assert.deepEqual(actionsFor("path", true), ["Editar", "Apagar"]);
  assert.deepEqual(actionsFor("?", true), []);
});

const view = { w: 375, h: 812, top: 70, bottom: 812 };
test("bolha acima do objeto, presa na tela, e embaixo quando não cabe em cima", () => {
  const b = bubbleAt({ x: 5, y: 300 }, { w: 200, h: 50 }, view);
  assert.equal(b.x, 8);
  assert.equal(b.below, false);
  assert.equal(b.y, 300 - 12 - 50);
  assert.equal(bubbleAt({ x: 370, y: 300 }, { w: 200, h: 50 }, view).x, 375 - 8 - 200);
  const low = bubbleAt({ x: 180, y: 90 }, { w: 200, h: 50 }, view);
  assert.equal(low.below, true);
  assert.equal(low.y, 90 + 12);
});

test("pescador: ver caixas e ir até; editando também mover e apagar", () => {
  assert.deepEqual(actionsFor("pescador", false), ["Ver caixas", "Ir até"]);
  assert.deepEqual(actionsFor("pescador", true), ["Ver caixas", "Ir até", "Mover", "Apagar"]);
});

test("sala: ver, ir até; em Editar também mover e apagar", () => {
  assert.deepEqual(actionsFor("room", false), ["Ver sala", "Ir até"]);
  assert.deepEqual(actionsFor("room", true), ["Ver sala", "Ir até", "Mover", "Apagar"]);
});
