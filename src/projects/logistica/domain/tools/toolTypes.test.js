import test from "node:test";
import assert from "node:assert/strict";
import { TOOL_TYPES, GENERIC_SIZE, toolSize, isKnownType, defaultSize } from "./toolTypes.js";

test("toolSize: tipo e tamanho; tamanho inválido cai no padrão; tipo desconhecido é genérico", () => {
  assert.deepEqual(toolSize({ type: "furadeira", size: "compacta" }), { w: 0.2, d: 0.16, h: 0.055 });
  assert.deepEqual(toolSize({ type: "furadeira", size: "xx" }), TOOL_TYPES.furadeira.sizes.grande);
  assert.deepEqual(toolSize({ type: "furadeira" }), TOOL_TYPES.furadeira.sizes.grande);
  assert.deepEqual(toolSize({ type: "torquimetro" }), { w: 0.42, d: 0.05, h: 0.035 });
  assert.deepEqual(toolSize({ type: "lixadeira" }), GENERIC_SIZE);
});

test("tipos conhecidos, tamanho padrão e calibração", () => {
  assert.equal(isKnownType("chave-mandril"), true);
  assert.equal(isKnownType("lixadeira"), false);
  assert.equal(defaultSize("martelete"), "grande");
  assert.equal(defaultSize("torquimetro"), "unica");
  assert.equal(defaultSize("martelete-rebite"), "3x");
  assert.deepEqual(toolSize({ type: "martelete-rebite", size: "4x" }), { w: 0.235, d: 0.165, h: 0.055 });
  assert.deepEqual(toolSize({ type: "caixa-estampos" }), { w: 0.25, d: 0.17, h: 0.05 });
  assert.equal(TOOL_TYPES.torquimetro.calibrationDays, 180);
  assert.equal(TOOL_TYPES.furadeira.calibrates, false);
});
