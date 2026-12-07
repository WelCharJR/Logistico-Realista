import test from "node:test";
import assert from "node:assert/strict";
import { syncLabel } from "./syncLabel.js";

const main = (o) => { const r = syncLabel(o); return { tone: r.tone, text: r.text }; };

test("sem nuvem: sem indicador", () => {
  assert.equal(syncLabel({ status: null }), null);
  assert.equal(syncLabel({}), null);
});

test("estados da sincronização", () => {
  assert.deepEqual(main({ status: "synced" }), { tone: "ok", text: "Sincronizado" });
  assert.deepEqual(main({ status: "saving" }), { tone: "busy", text: "Enviando…" });
});

test("sem internet: diz quantas mudanças estão guardadas no aparelho", () => {
  assert.deepEqual(main({ status: "offline", pending: 3 }), { tone: "warn", text: "Sem internet · 3 mudanças guardadas" });
  assert.equal(syncLabel({ status: "offline", pending: 1 }).text, "Sem internet · 1 mudança guardada");
  assert.equal(syncLabel({ status: "offline", pending: 0 }).text, "Sem internet · tudo salvo aqui");
  assert.equal(syncLabel({ status: "offline" }).text, "Sem internet · tudo salvo aqui");
});

test("conflito vence qualquer estado", () => {
  assert.deepEqual(main({ status: "synced", conflict: true }), { tone: "alert", text: "Conflito: backup baixado" });
  assert.equal(syncLabel({ status: "offline", pending: 2, conflict: true }).tone, "alert");
});

test("palavra curta (chip do celular) e texto da barra do PC", () => {
  const pick = (o) => (({ short, bar }) => ({ short, bar }))(syncLabel(o));
  assert.deepEqual(pick({ status: "synced" }), { short: "Online", bar: "Online" });
  assert.deepEqual(pick({ status: "saving" }), { short: "Enviando…", bar: "Enviando…" });
  assert.deepEqual(pick({ status: "offline", pending: 3 }), { short: "Offline · 3", bar: "Offline · 3 guardadas" });
  assert.deepEqual(pick({ status: "offline", pending: 1 }), { short: "Offline · 1", bar: "Offline · 1 guardada" });
  assert.deepEqual(pick({ status: "offline", pending: 0 }), { short: "Offline", bar: "Offline" });
  assert.deepEqual(pick({ status: "synced", conflict: true }), { short: "Conflito", bar: "Conflito: backup baixado" });
});

test("sem login: a fábrica da nuvem fica fechada e o chip pede para entrar", () => {
  assert.deepEqual(main({ status: "locked" }), { tone: "warn", text: "Entre para ver a fábrica compartilhada" });
  assert.equal(syncLabel({ status: "locked" }).short, "Entrar");
});
