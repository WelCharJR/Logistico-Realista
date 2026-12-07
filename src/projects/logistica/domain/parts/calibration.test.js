import test from "node:test";
import assert from "node:assert/strict";
import { CARD, KEY, calibrationEdge, fitsScreen, loadCalibration, pxPerMmFromCard, realSizePx, saveCalibration } from "./calibration.js";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const broken = { getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); } };

test("cartão de crédito tem 85,60 × 53,98 mm e a chave é logistico:mm-px", () => {
  assert.deepEqual(CARD, { w: 85.6, h: 53.98 });
  assert.equal(KEY, "logistico:mm-px");
});

test("px por mm a partir da largura do cartão na tela", () => {
  assert.equal(pxPerMmFromCard(85.6 * 6), 6);
});

test("calibração absurda é recusada (fora de 2 a 30 px/mm)", () => {
  assert.equal(pxPerMmFromCard(10), null);
  assert.equal(pxPerMmFromCard(10000), null);
  assert.equal(pxPerMmFromCard(NaN), null);
});

test("salva e lê a calibração", () => {
  const s = memory();
  assert.equal(loadCalibration(s), null);
  assert.equal(saveCalibration(s, 6.5), true);
  assert.equal(loadCalibration(s), 6.5);
  s.setItem(KEY, "999");
  assert.equal(loadCalibration(s), null);
});

test("armazenamento com erro não quebra", () => {
  assert.equal(loadCalibration(broken), null);
  assert.equal(saveCalibration(broken, 6), false);
  assert.equal(loadCalibration(undefined), null);
});

test("tamanho real em px e se cabe na tela", () => {
  assert.equal(realSizePx(10, 6), 60);
  assert.equal(fitsScreen([100, 10, 10], { width: 700, height: 400 }, 6), true);
  assert.equal(fitsScreen([200, 10, 10], { width: 700, height: 400 }, 6), false);
});

test("tela estreita: calibra pela borda menor do cartão (53,98 mm)", () => {
  assert.equal(pxPerMmFromCard(53.98 * 6, CARD.h), 6);
  assert.equal(calibrationEdge(390, 6), CARD.h);
  assert.equal(calibrationEdge(1000, 6), CARD.w);
});

test("em pé: o maior lado vai na altura da tela", () => {
  assert.equal(fitsScreen([100, 10, 10], { width: 390, height: 700 }, 6, true), true);
  assert.equal(fitsScreen([100, 10, 10], { width: 390, height: 700 }, 6, false), false);
  assert.equal(fitsScreen([10, 80, 10], { width: 390, height: 700 }, 6, true), false);
});

test("orientação padrão: em pé quando a área é mais alta que larga", async () => {
  const { defaultUpright } = await import("./calibration.js");
  assert.equal(defaultUpright({ width: 390, height: 600 }), true);
  assert.equal(defaultUpright({ width: 800, height: 500 }), false);
});

test("ajuste fino da calibração não sai da faixa", async () => {
  const { clampCardPx } = await import("./calibration.js");
  assert.equal(clampCardPx(CARD.h * 30 + 5, CARD.h), Math.round(CARD.h * 30));
  assert.equal(clampCardPx(10, CARD.w), Math.round(CARD.w * 2));
  assert.equal(clampCardPx(400, CARD.w), 400);
});
