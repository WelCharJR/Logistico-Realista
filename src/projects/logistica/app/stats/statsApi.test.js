import test from "node:test";
import assert from "node:assert/strict";
import { createStatsApi } from "./statsApi.js";

function fakeClient(result) {
  const calls = [];
  const from = (table) => {
    const q = { table, ops: [] };
    calls.push(q);
    const p = new Proxy({}, { get: (_t, key) => (key === "then" ? (res, rej) => Promise.resolve(result(q)).then(res, rej) : (...args) => (q.ops.push([key, ...args]), p)) });
    return p;
  };
  return { calls, from };
}

test("indicadores: lê retiradas, reposição e fechamentos do período (abertas sempre entram)", async () => {
  const c = fakeClient((q) => ({ data: [{ t: q.table }], error: null }));
  const res = await createStatsApi(c).load(7);
  assert.deepEqual(res, { checkouts: [{ t: "tool_checkouts" }], replenish: [{ t: "replenish_requests" }], closings: [{ t: "shift_closings" }] });
  const by = Object.fromEntries(c.calls.map((q) => [q.table, q.ops]));
  assert.match(by.tool_checkouts.find(([k]) => k === "or")[1], /returned_at\.is\.null,taken_at\.gte\..*returned_at\.gte\./);
  assert.match(by.replenish_requests.find(([k]) => k === "or")[1], /status\.in\.\(aberto,recolhido,pronto\),created_at\.gte\.,?|status\.in\.\(aberto,recolhido,pronto\)/);
  assert.equal(by.shift_closings.find(([k]) => k === "gte")[1], "closed_at");
});

test("indicadores: tabela de fechamentos ainda não criada = lista vazia; outro erro = falha", async () => {
  const missing = fakeClient((q) => (q.table === "shift_closings" ? { data: null, error: { code: "42P01", message: "x" } } : { data: [], error: null }));
  assert.deepEqual((await createStatsApi(missing).load(30)).closings, []);
  const broken = fakeClient(() => ({ data: null, error: { code: "500", message: "caiu" } }));
  await assert.rejects(createStatsApi(broken).load(30));
});
