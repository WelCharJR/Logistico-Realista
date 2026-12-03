import test from "node:test";
import assert from "node:assert/strict";
import { fieldLayout, FIELD_COLORS } from "./fieldLayout.js";

test("plantações: mesma semente, mesmas faixas", () => {
  assert.deepEqual(fieldLayout(3), fieldLayout(3));
  assert.notDeepEqual(fieldLayout(3), fieldLayout(4));
});

test("plantações: cobrem o quadro inteiro, dentro de 0..1, com cores da paleta", () => {
  const list = fieldLayout(7);
  const area = list.reduce((s, f) => s + f.w * f.h, 0);
  assert.ok(Math.abs(area - 1) < 1e-9);
  for (const f of list) {
    assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= 1 + 1e-9 && f.y + f.h <= 1 + 1e-9);
    assert.ok(FIELD_COLORS[f.kind].includes(f.color));
  }
  assert.ok(list.some((f) => f.kind === "soil") && list.some((f) => f.kind === "forest"));
});

test("plantações: tons contidos, perto da grama do pátio (nada de colcha de retalhos saturada)", () => {
  const sat = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b);
    return max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
  };
  for (const shades of Object.values(FIELD_COLORS)) for (const c of shades) assert.ok(sat(c) <= 0.5, `${c} saturada demais (${sat(c).toFixed(2)})`);
});
