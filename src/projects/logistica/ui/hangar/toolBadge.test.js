import test from "node:test";
import assert from "node:assert/strict";
import { toolBadge, drawerSummary } from "./toolBadge.js";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const ago = (d) => new Date(NOW - d * 864e5).toISOString();

test("selos da ferramenta, na ordem de importância", () => {
  assert.deepEqual(toolBadge({ type: "furadeira" }, NOW), { label: "No lugar", tone: "green" });
  assert.deepEqual(toolBadge({ type: "furadeira", out: { who: "J. Silva", since: ago(2) } }, NOW), { label: "Fora · J. Silva há 2 dias", tone: "red" });
  assert.deepEqual(toolBadge({ type: "furadeira", out: { who: "Ana", since: ago(0) } }, NOW), { label: "Fora · Ana desde hoje", tone: "red" });
  assert.deepEqual(toolBadge({ type: "torquimetro", calibratedAt: ago(170) }, NOW), { label: "Calibrar em 10 dias", tone: "amber" });
  assert.deepEqual(toolBadge({ type: "torquimetro", calibratedAt: ago(200) }, NOW), { label: "Calibração vencida", tone: "red" });
  assert.deepEqual(toolBadge({ type: "torquimetro", calibratedAt: ago(200), out: { who: "Ana", since: ago(1) } }, NOW).label, "Fora · Ana há 1 dia · calibração vencida");
});

test("resumo da gaveta", () => {
  const d = { id: "3", depth: "rasa", tools: [{ type: "furadeira" }, { type: "furadeira", out: { who: "A", since: ago(1) } }, { type: "torquimetro", calibratedAt: ago(170) }] };
  assert.equal(drawerSummary(d, NOW), "3 ferramentas · 1 fora · 1 calibrar");
  assert.equal(drawerSummary({ ...d, tools: [] }, NOW), "Vazia");
});

test("separada na caixa, ainda sem registro: 'Na caixa', não 'No lugar' (e entra na conta da gaveta)", () => {
  assert.deepEqual(toolBadge({ type: "furadeira" }, NOW, true), { label: "Na caixa · falta levar", tone: "amber" });
  assert.equal(toolBadge({ type: "furadeira", out: { who: "Ana", since: ago(0) } }, NOW, true).label, "Fora · Ana desde hoje", "levada por alguém: vale a retirada");
  const drawer = { tools: [{ id: "1", type: "furadeira" }, { id: "2", type: "furadeira" }] };
  assert.equal(drawerSummary(drawer, NOW, (t) => t.id === "1"), "2 ferramentas · 1 na caixa");
});
