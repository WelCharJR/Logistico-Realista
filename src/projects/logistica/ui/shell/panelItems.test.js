import test from "node:test";
import assert from "node:assert/strict";
import { menuTone, panelItems } from "./panelItems.js";

const run = () => {};
const base = { onOpenNav: run, onOpenInventory: run };
const ids = (items) => items.map((i) => i.id);
const toolbox = (extra = {}) => ({ available: true, view: "fechada", summary: { drafts: 0, mine: 0 }, open: run, close: run, ...extra });

test("menu do painel: só entra o que está disponível (sem nuvem e editando, sem reposição nem caixa)", () => {
  assert.deepEqual(ids(panelItems(base)), ["rota", "materiais"]);
  const all = panelItems({ ...base, rep: { available: true, openCount: 3 }, co: { activeId: "H-01", summary: { out: 2, overdue: 0 } }, toolbox: toolbox() });
  assert.deepEqual(ids(all), ["rota", "materiais", "reposicao", "fod", "caixa"]);
  assert.deepEqual(all.map((i) => i.count), [0, 0, 3, 2, 0]);
});

test("a caixa diz o que o botão faz; separadas sem registro chamam atenção", () => {
  const box = (t) => panelItems({ ...base, toolbox: t }).at(-1);
  assert.equal(box(toolbox()).label, "Abrir caixa");
  assert.equal(box(toolbox({ view: "aberta" })).label, "Fechar caixa");
  const drafts = box(toolbox({ summary: { drafts: 1, mine: 2 } }));
  assert.deepEqual([drafts.hint, drafts.count, drafts.tone], ["1 ainda não registrada", 1, "amber"]);
  assert.equal(box(toolbox({ summary: { drafts: 0, mine: 2 } })).hint, "2 com você");
});

test("ponto do botão Menu: vermelho com ferramenta atrasada, amarelo com algo esperando, nada no resto", () => {
  const fod = (out, overdue) => panelItems({ ...base, co: { activeId: "H-01", summary: { out, overdue } } });
  assert.equal(menuTone(fod(2, 1)), "red");
  assert.equal(menuTone(fod(2, 0)), "amber");
  assert.equal(menuTone(fod(0, 0)), null);
  assert.equal(fod(2, 1).at(-1).hint, "2 fora, 1 atrasada");
  const wait = panelItems({ ...base, co: { mode: "wait", activeId: "H-01", summary: { out: 2, overdue: 1 } } }).at(-1);
  assert.deepEqual([wait.hint, wait.count], ["Carregando as retiradas…", 0]);
});
