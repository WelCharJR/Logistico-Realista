import test from "node:test";
import assert from "node:assert/strict";
import { BOX, LID, boxItems, boxSummary, isMine, packTrays, trayToShow, pruneDraft, refKey, suggestedArea, toggleDraft } from "./toolbox.js";
import { openCheckouts, toolKey } from "./checkouts.js";
import { TOOL_TYPES } from "./toolTypes.js";

const NOW = Date.parse("2026-12-18T15:00:00Z");
const ago = (h) => new Date(NOW - h * 3600e3).toISOString();
const sq = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
const tool = (id, extra = {}) => ({ id, type: "chave-mandril", code: "FER-" + id, name: "Chave", out: null, calibratedAt: null, calibrationDays: null, ...extra });
const layoutWith = (tools) => ({
  kanbans: [],
  areas: [{ id: "A-1", name: "Asa KC-390", type: "wing", points: sq(0, 0, 10, 10) }],
  cabinets: [
    { id: "G-01", name: "Linha 3", x: 5, z: 5, drawers: [{ id: "1", tools }] },
    { id: "G-02", name: "Fora", x: 50, z: 50, drawers: [{ id: "1", tools: [tool("1-01")] }] },
  ],
});
const layout = layoutWith([tool("1-01"), tool("1-02"), tool("1-03", { type: "torquimetro", name: "Torquímetro" })]);
const ref = (toolId, cabinetId = "G-01") => ({ cabinetId, toolId });
const [A, B, C] = ["1-01", "1-02", "1-03"].map((t) => ref(t));
const me = { uid: "u1", who: "" };
const row = (r, extra = {}) => ({ id: "r-" + refKey(r), building_id: "H-02", cabinet_id: r.cabinetId, tool_id: r.toolId, tool_label: "FER-" + r.toolId + " Chave", area_id: null, area_name: null, taken_by: "u1", taken_by_name: "Wel", taken_at: ago(1), returned_at: null, ...extra });
const ctx = (rows = [], lay = layout, who = me) => ({ layout: lay, buildingId: "H-02", open: openCheckouts(lay, "H-02", rows), me: who, now: NOW });

test("toggleDraft: entra no fim e sai sem mexer nas outras", () => {
  const d = toggleDraft(toggleDraft([], A), B);
  assert.deepEqual(d, [A, B]);
  assert.deepEqual(toggleDraft(d, A), [B]);
});

test("pruneDraft: a que outra pessoa levou sai com o nome dela; as outras ficam", () => {
  const r = pruneDraft([A, B], ctx([row(A, { taken_by: "u2", taken_by_name: "Ana" })]));
  assert.deepEqual(r.draft, [B]);
  assert.equal(r.dropped.length, 1);
  assert.match(r.dropped[0].text, /^Ana acabou de retirar FER-1-01/);
});

test("pruneDraft: retirada por mim sai sem aviso (virou 'com você')", () => {
  assert.deepEqual(pruneDraft([A, B], ctx([row(A)])), { draft: [B], dropped: [] });
});

test("pruneDraft: calibração vencida e ferramenta apagada saem com o motivo", () => {
  const lay = layoutWith([tool("1-02"), tool("1-03", { type: "torquimetro", calibratedAt: "2025-01-01T00:00:00Z", calibrationDays: 180 })]);
  const r = pruneDraft([A, B, C], ctx([], lay));
  assert.deepEqual(r.draft, [B]);
  assert.match(r.dropped[0].text, /não existe mais/);
  assert.match(r.dropped[1].text, /FER-1-03.*Calibração vencida/);
});

test("pruneDraft: nada mudou devolve a mesma lista", () => {
  const d = [A, B];
  assert.equal(pruneDraft(d, ctx()).draft, d);
});

test("boxItems: minhas primeiro (a mais antiga antes), depois as separadas na ordem do toque", () => {
  const c = ctx([row(A, { taken_at: ago(1) }), row(C, { taken_at: ago(5) }), row(ref("1-01", "G-02"), { taken_by: "u2" })]);
  const items = boxItems({ ...c, draft: [B] });
  assert.deepEqual(items.map((i) => [i.key, i.state]), [[refKey(C), "comigo"], [refKey(A), "comigo"], [refKey(B), "separada"]]);
  assert.equal(items[0].tool.type, "torquimetro");
  assert.equal(items[0].checkout.id, "r-" + refKey(C));
});

test("boxItems: marcada e devolvendo só valem para as que estão comigo; a devolvida por outro aparelho some", () => {
  const rows = [row(A), row(B)];
  const sets = { draft: [C], checked: new Set([refKey(A), refKey(C)]), returning: new Set([refKey(B)]) };
  assert.deepEqual(boxItems({ ...ctx(rows), ...sets }).map((i) => i.state), ["marcada", "devolvendo", "separada"]);
  assert.deepEqual(boxItems({ ...ctx(), ...sets, draft: [] }), []);
});

test("boxItems: ferramenta minha apagada do layout aparece com o nome guardado", () => {
  const [i] = boxItems({ ...ctx([row(ref("9-99"))]), draft: [] });
  assert.deepEqual(i.tool, { id: "9-99", type: null, code: "FER-9-99 Chave", name: "" });
});

test("local: minhas são as com o meu nome em `out`", () => {
  const lay = layoutWith([tool("1-01", { out: { who: "Wel", since: ago(2) } }), tool("1-02", { out: { who: "Ana", since: ago(2) } })]);
  const items = boxItems({ ...ctx([], lay, { uid: "local", who: " wel " }), draft: [] });
  assert.deepEqual(items.map((i) => i.key), [refKey(A)]);
  assert.equal(isMine([...openCheckouts(lay, "H-02").values()][0], { uid: "local", who: "" }), false);
  assert.equal(isMine([...openCheckouts(lay, "H-02").values()][0], { uid: "u1", who: "Wel" }), false, "na nuvem, marcação antiga não é de ninguém");
});

const item = (key, type, size) => ({ key, tool: { id: key, type, size } });
const apart = (a, b) => a.tray !== b.tray || Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2;
const insideBox = (s) => Math.abs(s.x) + s.w / 2 <= BOX.w / 2 && Math.abs(s.z) + s.d / 2 <= BOX.d / 2 && s.h <= BOX.h;

test("packTrays: quem já tinha lugar não se mexe ao entrar ou sair outra", () => {
  const items = [item("a", "furadeira", "grande"), item("b", "martelo-borracha"), item("c", "chave-mandril")];
  const one = packTrays(items);
  const two = packTrays([items[1], items[2], item("d", "alicate-hilok")], one);
  assert.deepEqual(two.get("b"), one.get("b"));
  assert.deepEqual(two.get("c"), one.get("c"));
  assert.ok(!two.has("a"));
  assert.ok(two.has("d"));
});

test("packTrays: a nova vai para a que está aberta; cheias as 5 gavetas, usa a tampa antes de crescer", () => {
  const items = Array.from({ length: 40 }, (_, i) => item("t" + i, "furadeira", "grande"));
  assert.equal(packTrays(items.slice(0, 1), new Map(), LID).get("t0").tray, LID);
  assert.equal(packTrays(items.slice(0, 1), new Map(), -1).get("t0").tray, 0, "nenhuma aberta");
  const order = [...new Set([...packTrays(items).values()].map((s) => s.tray))];
  assert.deepEqual(order.slice(0, 7), [0, 1, 2, 3, 4, LID, 5]);
});

test("packTrays: sem espaço abre outra bandeja; 30 ferramentas têm todas um lugar, sem encostar", () => {
  const items = Array.from({ length: 30 }, (_, i) => item("t" + i, ["furadeira", "torquimetro", "alicate-hilok"][i % 3]));
  const spots = [...packTrays(items).values()];
  assert.equal(spots.length, 30);
  assert.ok(Math.max(...spots.map((s) => s.tray)) > 0);
  spots.forEach((s, i) => {
    assert.ok(insideBox(s), "dentro da bandeja");
    spots.slice(i + 1).forEach((o) => assert.ok(apart(s, o), "sem encostar"));
  });
});

test("toda ferramenta do catálogo, em todo tamanho, cabe na bandeja vazia", () => {
  for (const [type, { sizes }] of Object.entries(TOOL_TYPES))
    for (const size of Object.keys(sizes)) {
      const s = packTrays([item("x", type, size)]).get("x");
      assert.ok(s && s.tray === 0 && insideBox(s), type + "/" + size);
    }
});

test("suggestedArea: a área do gaveteiro da primeira separada; sem separadas, null", () => {
  assert.equal(suggestedArea(layout, [A, ref("1-01", "G-02")]).id, "A-1");
  assert.equal(suggestedArea(layout, [ref("1-01", "G-02"), A]), null);
  assert.equal(suggestedArea(layout, []), null);
});

test("refKey não se confunde com a chave do hangar", () => {
  assert.equal(toolKey("H-02", A.cabinetId, A.toolId), "H-02|" + refKey(A));
});

const many = (state, n, from = 1) => Array.from({ length: n }, (_, i) => ({ key: "G-01|" + state + (from + i), state, tool: tool(state + (from + i)) }));

test("boxSummary: separadas sem registro avisam em âmbar; sem elas, quantas estão com você", () => {
  const s = boxSummary({ items: [...many("separada", 5), ...many("comigo", 2)], mode: "pegar" });
  assert.deepEqual([s.drafts, s.mine, s.tone, s.text], [5, 2, "aviso", "5 ainda não registradas"]);
  assert.equal(boxSummary({ items: many("separada", 1), mode: "pegar" }).text, "1 ainda não registrada");
  const c = boxSummary({ items: many("comigo", 2), mode: "pegar" });
  assert.deepEqual([c.tone, c.text], ["calmo", "2 com você"]);
  assert.equal(boxSummary({ items: [], mode: "pegar" }).text, "Vazia");
});

test("boxSummary pegar: 'Levar 5'; sem separadas, esperando, gravando ou sem nome, desligado", () => {
  const items = many("separada", 5);
  assert.deepEqual(boxSummary({ items, mode: "pegar" }).primary, { label: "Levar 5", enabled: true });
  for (const off of [{ waiting: true }, { busy: true }, { needName: true }]) assert.equal(boxSummary({ items, mode: "pegar", ...off }).primary.enabled, false);
  assert.deepEqual(boxSummary({ items: many("comigo", 2), mode: "pegar" }).primary, { label: "Levar", enabled: false });
});

test("boxSummary devolver: 'Devolver 2 de 4'; a que está indo segue com você até o registro, e a barra diz", () => {
  const s = boxSummary({ items: [...many("marcada", 2), ...many("comigo", 2, 3), ...many("devolvendo", 1, 5)], mode: "devolver" });
  assert.deepEqual(s.primary, { label: "Devolver 2 de 4", enabled: true });
  assert.deepEqual([s.text, s.status], ["5 com você", "Registrando 1 devolução…"]);
  assert.equal(boxSummary({ items: many("devolvendo", 2), mode: "devolver" }).status, "Registrando 2 devoluções…");
  const rest = boxSummary({ items: many("comigo", 2), mode: "devolver" });
  assert.deepEqual([rest.primary.enabled, rest.status], [false, null]);
  // nenhuma marcada ainda: em vez de "Devolver 0 de 2", a barra diz o que fazer
  assert.deepEqual([rest.primary.label, rest.hint], ["Devolver", "Toque, dentro da caixa, em cada ferramenta que vai devolver."]);
  assert.equal(boxSummary({ items: many("comigo", 1), mode: "devolver" }).hint, "Toque na ferramenta, dentro da caixa, para devolver.");
  assert.equal(s.hint, null);
  assert.equal(boxSummary({ items: many("devolvendo", 2), mode: "devolver" }).hint, null, "já estão indo");
  assert.equal(boxSummary({ items: many("comigo", 2), mode: "pegar" }).hint, null);
});

test("seis parafusadeiras compactas cabem numa bandeja só", () => {
  const items = Array.from({ length: 6 }, (_, i) => ({ key: "G-01|" + i, tool: { type: "parafusadeira", size: "compacta" } }));
  assert.deepEqual([...packTrays(items).values()].map((s) => s.tray), [0, 0, 0, 0, 0, 0]);
});

test("bandeja à mostra: a atual se tem ferramenta; vazia, a primeira que tem; a pedida antes de tudo", () => {
  const spots = new Map([["a", { tray: 1 }], ["b", { tray: 2 }]]);
  assert.equal(trayToShow(spots, 2), 2);
  assert.equal(trayToShow(spots, 0), 1);
  assert.equal(trayToShow(spots, 1, "b"), 2);
  assert.equal(trayToShow(new Map(), 3), 0);
  assert.equal(trayToShow(new Map([...spots, ["c", { tray: LID }]]), 0), 1, "gaveta antes da tampa");
  assert.equal(trayToShow(new Map([["c", { tray: LID }]]), 0), LID);
});

test("boxSummary: botão desligado diz o motivo (sem a lista de retiradas; sem o nome no app local)", () => {
  const items = many("separada", 1);
  assert.equal(boxSummary({ items, mode: "pegar" }).reason, null);
  assert.equal(boxSummary({ items, mode: "pegar", busy: true }).reason, null);
  assert.equal(boxSummary({ items, mode: "pegar", waiting: true, needName: true }).reason, "Aguardando a lista de retiradas (sem conexão?).");
  assert.equal(boxSummary({ items, mode: "pegar", needName: true }).reason, "Diga na caixa quem está pegando.");
  assert.equal(boxSummary({ items: [], mode: "pegar", needName: true }).reason, null);
  // sem a lista não dá para afirmar que não há nada com a pessoa
  assert.deepEqual([boxSummary({ items: [], mode: "pegar", waiting: true }).text, boxSummary({ items: [], mode: "pegar", waiting: true }).reason], ["Caixa", "Aguardando a lista de retiradas (sem conexão?)."]);
});

test("pruneDraft: com a planta ainda por chegar, ferramenta desconhecida fica; levada por outra pessoa sai", () => {
  const draft = [ref("9-99"), ref("1-01")];
  const open = new Map();
  assert.equal(pruneDraft(draft, { layout, buildingId: "H-02", open, me: { uid: "u1" }, now: NOW, loaded: false }).draft, draft);
  assert.deepEqual(pruneDraft(draft, { layout, buildingId: "H-02", open, me: { uid: "u1" }, now: NOW }).draft, [ref("1-01")]);
});
