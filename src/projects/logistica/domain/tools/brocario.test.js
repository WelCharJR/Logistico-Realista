import test from "node:test";
import assert from "node:assert/strict";
import { BROCARIO, bitLabel, bitText, emptyBrocario, holes, holeAt, holeSpot, holeIds, normalizeBrocario, holePlace, validBrocario } from "./brocario.js";

test("caixa nova: 12 furos, todos com broca (as da rebitagem)", () => {
  const b = emptyBrocario("BRO-01", "Brocas linha 3", 2, 3);
  assert.equal(b.bits.length, holes);
  assert.equal(b.bits.filter((x) => x.d).length, 12);
  assert.deepEqual(b.bits.slice(0, 2).map((x) => [x.d, x.l, x.t]), [[2.49, 152, "ext6"], [3.26, 152, "ext6"]]);
  assert.equal(b.x, 2);
  assert.equal(b.rotation, 0);
  assert.ok(validBrocario(b));
});

test("furos em duas fileiras: a fileira 1 fica atrás e a etiqueta à frente do furo", () => {
  const first = holeSpot("1");
  const last = holeSpot("12");
  assert.ok(first.z > 0 && last.z < 0);
  assert.ok(first.x < last.x);
  assert.equal(holeIds().length, holes);
  assert.ok(holeSpot("1").x > -BROCARIO.w / 2);
});

test("etiqueta mostra diâmetro e comprimento", () => {
  assert.equal(bitLabel(4.8, 120), "4,8 × 120");
  assert.equal(bitText(4, 75), "Ø4 mm · 75 mm");
  assert.equal(bitLabel(null, null), "");
  assert.equal(bitText(null, null), "vazio");
});

test("normalizar completa furos faltantes e limita as medidas", () => {
  const n = normalizeBrocario({ id: "BRO-02", name: "B", x: "3", z: 1, bits: [{ id: "1", d: 4.8, l: 120 }, { id: "2", d: 99, l: 10 }] });
  assert.equal(n.bits.length, holes);
  assert.deepEqual(n.bits[0], { id: "1", d: 4.8, l: 120, s: null, t: "jobber" });
  assert.deepEqual(n.bits[1], { id: "2", d: BROCARIO.maxD, l: BROCARIO.minL, s: null, t: "jobber" });
  assert.deepEqual(n.bits[2], { id: "3", d: null, l: null, s: null, t: null });
  assert.equal(n.x, 0, "texto não vira número");
  assert.equal(n.z, 1);
});

test("backup cru: recusa furo a menos, medida fora da faixa e id repetido", () => {
  const good = emptyBrocario("BRO-01", "A", 0, 0);
  assert.ok(validBrocario(good));
  assert.ok(!validBrocario({ ...good, bits: good.bits.slice(0, 11) }));
  assert.ok(!validBrocario({ ...good, bits: good.bits.map((b, i) => (i ? b : { ...b, d: 20 })) }));
  assert.ok(!validBrocario({ ...good, bits: good.bits.map((b, i) => (i ? b : { ...b, id: "2" })) }));
  assert.ok(!validBrocario({ ...good, x: "1" }));
});

// --- revisão: tamanho, situação da broca e em cima do pescador ---
import { BIT_STATES, holeSpot as spotOf, placeOf, widthOf } from "./brocario.js";

test("tamanho: 8, 12, 16 ou 20 furos; a caixa alarga com as colunas", () => {
  assert.equal(holeIds(4).length, 8);
  assert.equal(holeIds(10).length, 20);
  assert.ok(widthOf(8) > widthOf(6) && Math.abs(widthOf(6) - BROCARIO.w) < 1e-9);
  const last = spotOf("16", 8);
  assert.ok(last.x > 0 && last.x < widthOf(8) / 2 && last.row === 1);
  const b = normalizeBrocario({ ...emptyBrocario("BRO-01", "x"), cols: 8 });
  assert.equal(b.bits.length, 16);
  assert.equal(normalizeBrocario({ ...emptyBrocario("BRO-01", "x"), cols: 7 }).cols, BROCARIO.cols);
});

test("situação da broca: faltando ou quebrada; o resto é ok", () => {
  assert.deepEqual(Object.keys(BIT_STATES), ["falta", "quebrada"]);
  const raw = emptyBrocario("BRO-01", "x");
  raw.bits[0] = { ...raw.bits[0], s: "falta" };
  raw.bits[1] = { ...raw.bits[1], s: "sumiu" };
  const b = normalizeBrocario(raw);
  assert.equal(b.bits[0].s, "falta");
  assert.equal(b.bits[1].s, null);
  assert.equal(validBrocario({ ...raw, bits: raw.bits.map((x) => ({ ...x, s: null })) }), true);
  assert.equal(validBrocario(raw), false);
});

test("em cima do pescador: segue o armário; sem armário, fica no chão onde estava", () => {
  const pe = { id: "PE-01", x: 4, z: 5, rotation: 90, boxes: [] };
  const b = { ...emptyBrocario("BRO-01", "x", 1, 1), on: "PE-01" };
  assert.deepEqual(placeOf(b, { pescadores: [pe] }), { x: 4, z: 5, rotation: 90, on: pe });
  assert.deepEqual(placeOf(b, { pescadores: [] }), { x: 1, z: 1, rotation: 0, on: null });
  assert.equal(normalizeBrocario({ ...b, on: 3 }).on, null);
  assert.equal(normalizeBrocario(b).on, "PE-01");
});

test("layout: brocário em cima de armário que não existe mais volta para o chão", async () => {
  const { normalizeLayout } = await import("../hangar/layout.js");
  const l = normalizeLayout({ kanbans: [], brocarios: [{ ...emptyBrocario("BRO-01", "x"), on: "PE-09" }], pescadores: [] });
  assert.equal(l.brocarios[0].on, null);
});

test("brocas guardam o tipo; caixa nova vem com 11 tipos diferentes para mostrar", async () => {
  const { BIT_TYPES } = await import("./bitTypes.js");
  const b = emptyBrocario("BRO-01", "x");
  const types = new Set(b.bits.filter((x) => x.d).map((x) => x.t));
  assert.equal(types.size, Object.keys(BIT_TYPES).length);
  assert.equal(validBrocario(b), true);
  assert.equal(normalizeBrocario({ ...b, bits: [{ id: "1", d: 4, l: 75 }] }).bits[0].t, "jobber"); // dado antigo
  assert.equal(validBrocario({ ...b, bits: b.bits.map((x, i) => (i ? x : { ...x, t: "furadeira" })) }), true); // backup de versão nova: carrega
  assert.equal(normalizeBrocario({ ...b, bits: [{ id: "1", d: 4, l: 75, t: "furadeira" }] }).bits[0].t, "jobber");
  assert.equal(validBrocario({ ...b, bits: b.bits.map((x, i) => (i ? x : { ...x, t: 7 })) }), false);
});

test("furo sob um ponto da caixa (hover): ida e volta com holeSpot, etiqueta conta, fora = null", () => {
  for (const cols of BROCARIO.colsOptions) {
    for (const id of holeIds(cols)) {
      const s = holeSpot(id, cols);
      assert.equal(holeAt(s.x, s.z, cols), id);
      assert.equal(holeAt(s.x + 0.01, s.z + 0.017, cols), id); // na etiqueta, um pouco ao lado
    }
  }
  assert.equal(holeAt(1, 0), null);
  assert.equal(holeAt(0, 0.2), null);
});

test("várias fileiras: furos contam da frente para o fundo e a maior caixa cabe no tampo do pescador", async () => {
  const { PESCADOR } = await import("../pescador/pescador.js");
  const { depthOf, widthOf } = await import("./brocario.js");
  const cols = Math.max(...BROCARIO.colsOptions);
  const rows = Math.max(...BROCARIO.rowsOptions);
  assert.ok(widthOf(cols) <= PESCADOR.w && depthOf(rows) <= PESCADOR.d);
  assert.ok(widthOf(cols) > PESCADOR.w * 0.85 && depthOf(rows) > PESCADOR.d * 0.8); // cobre quase todo
  assert.equal(depthOf(2), BROCARIO.d); // a caixa de sempre não muda
  for (const r of BROCARIO.rowsOptions) {
    const ids = holeIds(6, r);
    assert.equal(ids.length, 6 * r);
    assert.ok(holeSpot("1", 6, r).z > holeSpot(ids.at(-1), 6, r).z); // 1 na frente
    assert.ok(holeSpot(ids.at(-1), 6, r).y > holeSpot("1", 6, r).y); // degrau: a de trás mais alta
    for (const id of ids) {
      const s = holeSpot(id, 6, r);
      assert.equal(holeAt(s.x, s.z, 6, r), id);
      assert.equal(holeAt(s.x, s.z + 0.017, 6, r), id);
    }
  }
  const big = normalizeBrocario({ ...emptyBrocario("BRO-01", "x"), rows: 4, bits: [] });
  assert.equal(big.bits.length, 24);
  assert.equal(validBrocario({ ...emptyBrocario("BRO-01", "x"), rows: 9 }), false);
  assert.equal(validBrocario({ ...big, x: 0, z: 0 }), true);
});

test("onde fica o furo, olhando a caixa de frente", () => {
  assert.equal(holePlace("1", 18, 4), "fileira da frente, 1º da esquerda");
  assert.equal(holePlace("23", 18, 4), "2ª fileira, 5º da esquerda");
  assert.equal(holePlace("54", 18, 4), "3ª fileira, 18º da esquerda");
  assert.equal(holePlace("72", 18, 4), "fileira do fundo, 18º da esquerda");
  assert.equal(holePlace("7"), "fileira do fundo, 1º da esquerda"); // caixa padrão: 6 × 2
});
