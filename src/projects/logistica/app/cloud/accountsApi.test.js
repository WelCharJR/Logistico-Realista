import test from "node:test";
import assert from "node:assert/strict";
import { createAccountsApi, sortProfiles } from "./accountsApi.js";

// cliente falso: registra as chamadas e devolve { data, error } no fim da corrente
function fakeClient(result = { data: [], error: null }, invoke = { data: { ok: true }, error: null }) {
  const calls = [];
  const chain = (table) => {
    const q = { table, ops: [] };
    calls.push(q);
    const p = new Proxy(
      {},
      {
        get(_t, key) {
          if (key === "then") return (res, rej) => Promise.resolve(result).then(res, rej);
          return (...args) => (q.ops.push([key, ...args]), p);
        },
      },
    );
    return p;
  };
  return {
    calls,
    from: chain,
    functions: { invoke: async (name, opts) => (calls.push({ invoke: name, opts }), invoke) },
  };
}

test("lista: pendentes primeiro (mais antigos antes), depois os outros por nome", () => {
  const list = [
    { id: "a", status: "aprovado", display_name: "Zeca", created_at: "2026-01-01" },
    { id: "b", status: "pendente", display_name: "Bia", created_at: "2026-03-02" },
    { id: "c", status: "pendente", username: "caio", created_at: "2026-03-01" },
    { id: "d", status: "recusado", display_name: "Ana", created_at: "2026-01-01" },
  ];
  assert.deepEqual(sortProfiles(list).map((p) => p.id), ["c", "b", "d", "a"]);
});

test("decidir manda só situação e papel daquela conta", async () => {
  const c = fakeClient({ data: null, error: null });
  const r = await createAccountsApi(c).decide("u1", { status: "aprovado", role: "editor" });
  assert.deepEqual(r, { ok: true });
  assert.equal(c.calls[0].table, "profiles");
  assert.deepEqual(c.calls[0].ops, [["update", { status: "aprovado", role: "editor" }], ["eq", "id", "u1"]]);
});

test("erro do banco volta com o texto dele (ex.: último administrador)", async () => {
  const c = fakeClient({ data: null, error: { message: "Precisa ficar pelo menos um administrador." } });
  assert.deepEqual(await createAccountsApi(c).decide("u1", { status: "aprovado", role: "leitor" }), { error: "Precisa ficar pelo menos um administrador." });
});

test("redefinir senha e tirar acesso vão pela função contas-admin", async () => {
  const c = fakeClient();
  const api = createAccountsApi(c);
  assert.deepEqual(await api.resetPassword("u1", "novaSenha1"), { ok: true });
  assert.deepEqual(c.calls.at(-1), { invoke: "contas-admin", opts: { body: { action: "reset-password", userId: "u1", password: "novaSenha1" } } });
  await api.setAccess("u2", false);
  assert.deepEqual(c.calls.at(-1), { invoke: "contas-admin", opts: { body: { action: "set-access", userId: "u2", allow: false } } });
});

test("função recusou: devolve o erro em português que ela mandou", async () => {
  const c = fakeClient(undefined, { data: { error: "Só administradores." }, error: { message: "Edge Function returned a non-2xx status code" } });
  assert.deepEqual(await createAccountsApi(c).setAccess("u2", true), { error: "Só administradores." });
});

test("contagem de pendentes", async () => {
  const c = fakeClient({ count: 3, data: null, error: null });
  assert.equal(await createAccountsApi(c).pendingCount(), 3);
  assert.deepEqual(c.calls[0].ops, [["select", "id", { count: "exact", head: true }], ["eq", "status", "pendente"]]);
});

test("cada assinatura de mudanças usa um canal próprio (o painel e o contador ao mesmo tempo)", () => {
  const names = [];
  const removed = [];
  const channel = (name) => {
    names.push(name);
    const ch = { on: () => ch, subscribe: () => ch };
    return ch;
  };
  const api = createAccountsApi({ channel, removeChannel: (ch) => removed.push(ch) });
  const off1 = api.onChange(() => {});
  api.onChange(() => {});
  assert.equal(names.length, 2);
  assert.notEqual(names[0], names[1]);
  off1();
  assert.equal(removed.length, 1);
});
