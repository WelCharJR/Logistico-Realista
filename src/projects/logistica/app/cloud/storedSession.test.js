import test from "node:test";
import assert from "node:assert/strict";
import { storedSession } from "./storedSession.js";

const storageWith = (entries) => {
  const keys = Object.keys(entries);
  return { length: keys.length, key: (i) => keys[i] ?? null, getItem: (k) => entries[k] ?? null };
};

test("sem rede e com o login vencido: usa a sessão guardada pelo Supabase (só para saber quem é)", () => {
  const s = storedSession(storageWith({ "logistico:search": "x", "sb-abc-auth-token": JSON.stringify({ access_token: "t", user: { id: "u1", email: "ana@contas.x" } }) }));
  assert.deepEqual(s, { user: { id: "u1", email: "ana@contas.x" }, offline: true });
});

test("nada guardado, guardado quebrado ou sem usuário: nada", () => {
  assert.equal(storedSession(storageWith({})), null);
  assert.equal(storedSession(storageWith({ "sb-abc-auth-token": "{quebrado" })), null);
  assert.equal(storedSession(storageWith({ "sb-abc-auth-token": JSON.stringify({ access_token: "t" }) })), null);
  assert.equal(storedSession(null), null);
});
