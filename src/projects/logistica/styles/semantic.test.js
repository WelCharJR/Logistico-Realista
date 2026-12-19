import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// Cores com significado: o que a conversão de cores para tokens não pode estragar (revisão final).
const dir = new URL("./", import.meta.url);
const read = (f) => readFileSync(new URL(f, dir), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const all = readdirSync(dir).filter((f) => f.endsWith(".css")).map((f) => [f, read(f)]);
const rules = all.flatMap(([f, css]) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ f, sel: m[1].trim(), body: m[2] })));
const prop = (r, p) => r?.body.match(new RegExp("(?:^|;)\\s*" + p + "\\s*:\\s*([^;]+)"))?.[1].trim();
// como o navegador: das regras com esse seletor, vale a última que define a propriedade
const val = (sel, p) => rules.filter((r) => r.sel.split(",").map((x) => x.trim()).includes(sel) && prop(r, p)).map((r) => prop(r, p)).pop();
const tokens = read("00-tokens.css");
const rootVar = (name) => tokens.slice(0, tokens.indexOf(":root,")).match(new RegExp("--" + name + ":\\s*([^;]+);"))?.[1].trim();
const src = (p) => readFileSync(new URL("../" + p, dir), "utf8");

test("nenhuma regra pinta o texto da mesma cor do fundo", () => {
  for (const r of rules) {
    const bg = prop(r, "background"), color = prop(r, "color");
    if (bg && color && /^var\(--[\w-]+\)$/.test(bg)) assert.notEqual(color, bg, `${r.f}: ${r.sel}`);
  }
});

test("fundos de janela e gaveta usam o véu do tema, não azul", () => {
  for (const sel of [".kanban-backdrop", ".log-drawer-backdrop"]) assert.equal(val(sel, "background"), "var(--overlay)", sel);
});

test("chip do hangar no celular: texto normal, não azul", () => {
  assert.equal(val(".log-mobile-overlay", "color"), "var(--ink)");
});

test("legenda e pontos de estoque com as mesmas cores da cena 3D", () => {
  const kanban = src("scene/hangar/buildKanban.js");
  const tag = (k) => kanban.match(new RegExp(k + ': mat\\("(#[0-9a-f]+)"'))[1];
  assert.equal(rootVar("tag-low"), tag("low"));
  assert.equal(rootVar("tag-out"), tag("out"));
  assert.equal(rootVar("tag-unknown"), tag("unknown"));
  for (const k of ["low", "out", "unknown"]) assert.equal(val(".sw.tag-" + k, "background"), `var(--tag-${k})`);
  const supply = src("scene/hangar/buildSupply.js").match(/SUPPLY_COLORS = (\{[^}]+\})/)[1];
  const color = (k) => supply.match(new RegExp(k + ': "(#[0-9a-f]+)"'))[1];
  for (const [tone, key] of [["green", "ok"], ["amber", "low"], ["red", "out"], ["gray", "unknown"]]) {
    assert.equal(rootVar("supply-" + key), color(key));
    assert.equal(val(".log-stock-dot.tone-" + tone, "background"), `var(--supply-${key})`);
  }
});

test("estado 'ok' (verde) continua verde", () => {
  for (const r of rules.filter((x) => /green/.test(x.sel))) {
    const bg = prop(r, "background");
    if (bg) assert.ok(!["var(--line)", "var(--hover)"].includes(bg), `${r.f}: ${r.sel} ficou cinza`);
  }
});

test("sinais em amarelo (estrela, lâmpada, faixa de acabando) usam o amarelo de sinal, e o semáforo fica escuro", () => {
  assert.equal(rootVar("signal-yellow"), "#f2b51d");
  assert.match(val(".log-chip-star", "color"), /signal-yellow/);
  assert.match(val(".log-andon i.yellow", "background"), /signal-yellow/);
  assert.match(val(".kanban-bin.stock-low", "box-shadow"), /signal-yellow/);
  assert.equal(val(".log-andon", "background"), "var(--andon-housing)");
  assert.ok(rootVar("andon-housing"));
});

test("foco visível nos campos e listras na barra da rota", () => {
  for (const sel of [".log-search:focus-within", ".log-form input:focus", ".kanban-slot-editor input:focus"]) assert.match(val(sel, "box-shadow"), /var\(--focus-ring\)/, sel);
  const g = val(".log-nav-mixbar", "background");
  const stops = [...g.matchAll(/var\(--[\w-]+\)/g)].map((m) => m[0]);
  assert.ok(new Set(stops).size >= 2, "listras com uma cor só: " + g);
});

test("botão de perigo: vermelho sólido só no diálogo de confirmação; fora dele o texto fica legível no hover", () => {
  assert.equal(val(".log-btn.danger", "color"), "var(--red)", "fora do diálogo o texto é vermelho (o hover clareia o fundo)");
  assert.equal(val(".log-dialog .log-btn.danger", "background"), "var(--red)");
  // a faixa do segurar para remover precisa aparecer sobre o fundo vermelho-claro do botão
  assert.notEqual(val(".log-hold-fill", "background"), val(".log-btn.danger", "background"));
});

test("azul só nos kanbans: o destaque da tela (botões, ícones, ligados) é neutro nos dois temas", () => {
  for (const [, name, hex] of tokens.matchAll(/--(accent(?:-2|-soft)?):\s*(#[0-9a-f]{6})/g)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) <= 8, `--${name} ${hex} tem cor`);
  }
  assert.equal(all.filter(([, css]) => /var\(--blue/.test(css)).map(([f]) => f).join(), "", "sem token azul solto");
  for (const sel of [".log-btn.primary", ".log-update button"]) assert.equal(val(sel, "background"), "var(--accent)", sel);
  assert.equal(val(".log-kpi-icon", "color"), "var(--muted)");
  for (const sel of [".sw.filled", ".log-row-bar i"]) assert.equal(val(sel, "background"), "var(--bin)", sel);
});
