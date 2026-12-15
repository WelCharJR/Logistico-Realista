import test from "node:test";
import assert from "node:assert/strict";
import { createCheckoutApi } from "./checkoutApi.js";

// cliente falso: registra as chamadas e devolve { data, error } no fim da corrente
function fakeClient(result = { data: [], error: null }) {
  const calls = [];
  const from = (table) => {
    const q = { table, ops: [] };
    calls.push(q);
    const p = new Proxy({}, { get: (_t, key) => (key === "then" ? (res, rej) => Promise.resolve(typeof result === "function" ? result(q) : result).then(res, rej) : (...args) => (q.ops.push([key, ...args]), p)) });
    return p;
  };
  return { calls, from };
}
const ops = (c) => c.calls[0].ops.map(([k]) => k);

test("lista: abertas e devolvidas nos últimos 30 dias da fábrica", async () => {
  const c = fakeClient({ data: [{ id: "r1" }], error: null });
  assert.deepEqual(await createCheckoutApi(c).list(), [{ id: "r1" }]);
  assert.equal(c.calls[0].table, "tool_checkouts");
  const q = c.calls[0].ops;
  assert.deepEqual(q.find(([k]) => k === "eq"), ["eq", "factory_id", "main"]);
  assert.match(q.find(([k]) => k === "or")[1], /^returned_at\.is\.null,returned_at\.gte\./);
});

test("lista sem a tabela criada ainda: null, sem erro", async () => {
  for (const code of ["PGRST205", "42P01"]) assert.equal(await createCheckoutApi(fakeClient({ data: null, error: { code, message: "x" } })).list(), null);
});

test("lista com erro de rede lança", async () => {
  await assert.rejects(createCheckoutApi(fakeClient({ data: null, error: { message: "Failed to fetch" } })).list());
});

test("retirar: grava só ferramenta e área; outra pessoa antes = exists; sem permissão = denied", async () => {
  const c = fakeClient({ data: { id: "r1" }, error: null });
  const fields = { building_id: "H-02", cabinet_id: "G-01", tool_id: "1-01", tool_label: "TQ", area_id: "A-1", area_name: "Asa" };
  assert.deepEqual(await createCheckoutApi(c).take(fields), { ok: true, row: { id: "r1" } });
  assert.deepEqual(c.calls[0].ops[0], ["insert", { ...fields, factory_id: "main" }]);
  assert.deepEqual(await createCheckoutApi(fakeClient({ data: null, error: { code: "23505" } })).take(fields), { exists: true });
  assert.deepEqual(await createCheckoutApi(fakeClient({ data: null, error: { code: "42501" } })).take(fields), { denied: true });
});

test("devolver: só a aberta; nada gravado = alguém já devolveu (ou sem permissão)", async () => {
  const c = fakeClient({ data: [{ id: "r1", returned_at: "x" }], error: null });
  assert.deepEqual(await createCheckoutApi(c).giveBack("r1"), { ok: true, row: { id: "r1", returned_at: "x" } });
  assert.ok(ops(c).includes("is"));
  assert.deepEqual(c.calls[0].ops.find(([k]) => k === "is"), ["is", "returned_at", null]);
  assert.deepEqual(await createCheckoutApi(fakeClient({ data: [], error: null })).giveBack("r1"), { changed: true });
});
