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
