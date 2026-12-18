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
  assert.deepEqual(QUALITY.ultra, { ao: true, smaa: true, shadowMap: 4096, treeShadows: true, grassBlades: true, pixelRatio: 2, supersample: true });
  assert.equal(QUALITY.padrao.grassBlades, false, "padrão: sem folhas de grama (placa integrada)");
  assert.equal(QUALITY.alto.grassBlades, true);
  assert.equal(QUALITY.padrao.pixelRatio, 1.5, "padrão: degrau de verdade para placa integrada");
  assert.equal(QUALITY.padrao.shadowMap, 2048);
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

// Medido na RX 6750 XT (Wel, fps baixo com as sombras das árvores no ultra): com ~10 mil árvores
// balançando, o mapa de sombra é redesenhado a cada quadro; 8192 custava 23 ms por quadro na placa,
// 6144 custava 17 ms e 4096, 8 ms. Nenhum nível passa de 4096.
test("mapa de sombra no máximo 4096 em todos os níveis", () => {
  for (const [level, q] of Object.entries(QUALITY)) assert.ok(q.shadowMap <= 4096, level + ": " + q.shadowMap);
  assert.equal(QUALITY.ultra.treeShadows, true, "o ultra continua com a sombra das árvores");
});

test("lastLevel: o último nível do pátio, manual ou automático; sem nada, alto", async () => {
  const { lastLevel, QUALITY_KEY } = await import("./quality.js");
  const mem = (v) => ({ getItem: () => v });
  assert.equal(lastLevel(mem(null)), "alto");
  assert.equal(lastLevel(mem(JSON.stringify({ level: "padrao", manual: false }))), "padrao");
  assert.equal(lastLevel(mem(JSON.stringify({ level: "ultra", manual: true }))), "ultra");
  assert.equal(lastLevel(mem("lixo")), "alto");
  assert.equal(lastLevel(mem(JSON.stringify({ level: "xx" }))), "alto");
  assert.equal(typeof QUALITY_KEY, "string");
});
