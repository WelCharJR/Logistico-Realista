import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Contraste WCAG dos tokens de 00-tokens.css nos dois temas (texto legível no claro e no escuro).
const css = readFileSync(new URL("./00-tokens.css", import.meta.url), "utf8");
const block = (selector) => {
  const i = css.indexOf(selector + " {");
  assert.ok(i >= 0, "bloco " + selector + " não encontrado");
  const body = css.slice(i, css.indexOf("}", i));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
};
const rgba = (v) => {
  if (v.startsWith("#")) {
    const h = v.length === 4 ? [...v.slice(1)].map((c) => c + c).join("") : v.slice(1, 7);
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1);
  }
  const m = v.match(/rgba?\(([^)]+)\)/);
  assert.ok(m, "cor não reconhecida: " + v);
  const p = m[1].split(",").map((n) => parseFloat(n));
  return [p[0], p[1], p[2], p[3] ?? 1];
};
const over = (top, under) => top.slice(0, 3).map((c, i) => c * top[3] + under[i] * (1 - top[3])).concat(1);
const lum = ([r, g, b]) => {
  const ch = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

for (const [name, selector] of [["claro", ':root[data-theme="light"]'], ["escuro", ':root[data-theme="dark"]']]) {
  test("contraste do tema " + name, () => {
    const t = block(selector);
    const bg = rgba(t.bg);
    const panel = over(rgba(t.card), bg);
    const c = (k) => over(rgba(t[k]), bg);
    const need = [
      ["ink", bg, 4.5], ["ink", panel, 4.5], ["muted", panel, 4.5], ["red", panel, 4.5],
      ["green", panel, 3], ["yellow", panel, 3],
    ];
    for (const [k, under, min] of need) assert.ok(ratio(c(k), under) >= min, `${name}: --${k} tem ${ratio(c(k), under).toFixed(2)}:1 (mínimo ${min})`);
    assert.ok(ratio(c("on-accent"), c("accent")) >= 4.5, `${name}: texto no destaque tem ${ratio(c("on-accent"), c("accent")).toFixed(2)}:1`);
  });
}

test("caixas do kanban: o mesmo azul nos dois temas", () => {
  assert.equal(block(":root").bin, "#2f55e4");
});
