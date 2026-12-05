import test from "node:test";
import assert from "node:assert/strict";
import { syncLabel } from "./syncLabel.js";

test("sem nuvem: sem indicador", () => {
  assert.equal(syncLabel({ status: null }), null);
  assert.equal(syncLabel({}), null);
});

test("estados da sincronização", () => {
  assert.deepEqual(syncLabel({ status: "synced" }), { tone: "ok", text: "Sincronizado" });
  assert.deepEqual(syncLabel({ status: "saving" }), { tone: "busy", text: "Enviando…" });
});

test("sem internet: diz quantas mudanças estão guardadas no aparelho", () => {
  assert.deepEqual(syncLabel({ status: "offline", pending: 3 }), { tone: "warn", text: "Sem internet · 3 mudanças guardadas" });
  assert.equal(syncLabel({ status: "offline", pending: 1 }).text, "Sem internet · 1 mudança guardada");
  assert.equal(syncLabel({ status: "offline", pending: 0 }).text, "Sem internet · tudo salvo aqui");
  assert.equal(syncLabel({ status: "offline" }).text, "Sem internet · tudo salvo aqui");
});

test("conflito vence qualquer estado", () => {
  assert.deepEqual(syncLabel({ status: "synced", conflict: true }), { tone: "alert", text: "Conflito: backup baixado" });
  assert.equal(syncLabel({ status: "offline", pending: 2, conflict: true }).tone, "alert");
});
