import test from "node:test";
import assert from "node:assert/strict";
import { QUALITY, QUALITY_ORDER, QUALITY_KEY, pickLevel, readQuality, writeQuality, createFrameMeter } from "./quality.js";

const mem = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

test("qualidade: três níveis na ordem", () => {
  assert.deepEqual(QUALITY_ORDER, ["padrao", "alto", "ultra"]);
  assert.equal(QUALITY_KEY, "logistico:qualidade");
  assert.deepEqual(QUALITY.ultra, { ao: true, smaa: true, shadowMap: 8192, treeShadows: true, pixelRatio: 2, supersample: true });
  assert.equal(QUALITY.padrao.pixelRatio, 2, "padrão = visual de hoje (até 2× em telas retina)");
  assert.equal(QUALITY.padrao.ao, false);
});

test("qualidade: escolha automática pela média de quadro", () => {
  assert.equal(pickLevel("padrao", 40), "padrao");
  assert.equal(pickLevel("alto", 23), "padrao");
  assert.equal(pickLevel("ultra", 23), "alto");
  assert.equal(pickLevel("alto", 9), "ultra");
  assert.equal(pickLevel("ultra", 9), "ultra");
  assert.equal(pickLevel("alto", 16.7), "ultra", "preso no vsync de 60 Hz conta como rápido");
  assert.equal(pickLevel("padrao", 16.7), "alto", "o padrão também sobe");
  assert.equal(pickLevel("alto", 20), "alto");
});

test("qualidade: valor salvo inválido cai no automático em alto", () => {
  for (const v of ["lixo", '{"level":"mega"}', '{"level":"constructor"}', '{"level":"toString","manual":true}', null]) assert.deepEqual(readQuality(mem(v === null ? {} : { [QUALITY_KEY]: v })), { level: "alto", manual: false });
  const s = mem();
  writeQuality(s, { level: "ultra", manual: true });
  assert.deepEqual(readQuality(s), { level: "ultra", manual: true });
  writeQuality(s, { level: "padrao", manual: false });
  assert.deepEqual(readQuality(s), { level: "alto", manual: false }, "o automático recomeça do alto a cada abertura");
  assert.deepEqual(readQuality(null), { level: "alto", manual: false });
});

test("qualidade: medidor ignora o começo e devolve a média ao fechar a janela", () => {
  const m = createFrameMeter({ windowMs: 2000, skip: 30 });
  for (let i = 0; i < 30; i++) assert.equal(m.push(100), null);
  let out = null;
  let n = 0;
  while (out === null && n < 500) {
    out = m.push(16);
    n++;
  }
  assert.equal(out, 16);
  assert.equal(n, 125); // 125 × 16 ms = 2000 ms
  assert.equal(m.push(16), null, "uma vez por reset");
  m.reset();
  for (let i = 0; i < 30; i++) m.push(5);
  let again = null;
  for (let i = 0; i < 200 && again === null; i++) again = m.push(20);
  assert.equal(again, 20);
});
