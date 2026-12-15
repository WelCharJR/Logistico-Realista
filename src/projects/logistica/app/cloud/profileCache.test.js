import test from "node:test";
import assert from "node:assert/strict";
import { createProfileCache } from "./profileCache.js";

const fakeStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};

test("guarda e lê o perfil por conta, só os campos que importam", () => {
  const st = fakeStorage();
  const cache = createProfileCache(st);
  cache.write("u1", { id: "u1", status: "aprovado", role: "editor", username: "ana", display_name: "Ana", kind: "usuario", last_seen_at: "x" });
  assert.deepEqual(cache.read("u1"), { status: "aprovado", role: "editor", username: "ana", display_name: "Ana", kind: "usuario" });
  assert.ok(st.m.has("logistico:perfil:u1"));
  assert.equal(cache.read("u2"), null);
});

test("perfil guardado quebrado ou sem armazenamento: nada", () => {
  const st = fakeStorage();
  st.setItem("logistico:perfil:u1", "{quebrado");
  assert.equal(createProfileCache(st).read("u1"), null);
  const none = createProfileCache(null);
  none.write("u1", { status: "aprovado" });
  assert.equal(none.read("u1"), null);
});

test("limpa ao sair", () => {
  const st = fakeStorage();
  const cache = createProfileCache(st);
  cache.write("u1", { status: "pendente" });
  cache.clear("u1");
  assert.equal(cache.read("u1"), null);
});
