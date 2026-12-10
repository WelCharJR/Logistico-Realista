import test from "node:test";
import assert from "node:assert/strict";
import { SHEET, sheetHeights, snapSheet } from "./sheet.js";

const h800 = sheetHeights(800, 34);

test("alturas da folha numa tela de 800px com barra do iPhone", () => {
  assert.deepEqual(h800, { low: 130, mid: 360, full: 704 });
});

test("tela pequena (teclado aberto): as alturas continuam em ordem e não cobrem tudo", () => {
  const h = sheetHeights(400, 0);
  assert.ok(h.low < h.mid && h.mid < h.full, JSON.stringify(h));
  assert.ok(h.full <= 376, JSON.stringify(h));
});

test("tela minúscula: ainda em ordem", () => {
  const h = sheetHeights(200, 34);
  assert.ok(h.low < h.mid && h.mid < h.full, JSON.stringify(h));
});

test("soltar devagar vai para a altura mais perto", () => {
  assert.equal(snapSheet(h800, 300, 0), "mid");
  assert.equal(snapSheet(h800, 140, 0), "low");
  assert.equal(snapSheet(h800, 650, 0), "full");
});

test("soltar com embalo vai uma altura no sentido do gesto, sem pular duas", () => {
  assert.equal(snapSheet(h800, 200, 0.8), "mid");
  assert.equal(snapSheet(h800, 340, -0.8), "low");
  assert.equal(snapSheet(h800, 700, 0.9), "full");
  assert.equal(snapSheet(h800, 130, -SHEET.flick), "closed"); // embaixo de tudo, puxando para baixo: fecha
});

test("puxar para baixo a partir do resumo fecha a folha", () => {
  assert.equal(snapSheet(h800, 100, -0.8), "closed");
  assert.equal(snapSheet(h800, 60, 0), "closed");
  assert.equal(snapSheet(h800, 130, 0), "low");
});

test("resumo mais fino quando pedido (folha do hangar)", () => {
  const h = sheetHeights(800, 34, 64);
  assert.equal(h.low, 98);
  assert.ok(h.mid > h.low && h.full > h.mid);
});
