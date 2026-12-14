import { test } from "node:test";
import assert from "node:assert/strict";
import { rememberEdit, storedEdit } from "./editMode.js";

test("modo editar: abre em consulta e lembra a escolha", () => {
  const data = new Map();
  globalThis.localStorage = { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)) };
  try {
    assert.equal(storedEdit(), false);
    rememberEdit(true);
    assert.equal(storedEdit(), true);
    rememberEdit(false);
    assert.equal(storedEdit(), false);
  } finally {
    delete globalThis.localStorage;
  }
});

test("modo editar: sem armazenamento abre em consulta", () => {
  assert.equal(storedEdit(), false);
  rememberEdit(true); // não quebra
});
