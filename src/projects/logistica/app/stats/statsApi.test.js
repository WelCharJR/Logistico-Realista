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
  assert.deepEqual(res, { checkouts: [{ t: "tool_checkouts" }, { t: "tool_checkouts" }], replenish: [{ t: "replenish_requests" }], closings: [{ t: "shift_closings" }], truncated: false });
  const by = Object.fromEntries(c.calls.map((q) => [q.table, q.ops]));
  assert.match(by.tool_checkouts.find(([k]) => k === "or")[1], /taken_at\.gte\..*returned_at\.gte\./);
  assert.match(by.replenish_requests.find(([k]) => k === "or")[1], /status\.in\.\(aberto,recolhido,pronto\),created_at\.gte\.,?|status\.in\.\(aberto,recolhido,pronto\)/);
  assert.equal(by.shift_closings.find(([k]) => k === "gte")[1], "closed_at");
});

test("indicadores: tabela de fechamentos ainda não criada = lista vazia; outro erro = falha", async () => {
  const missing = fakeClient((q) => (q.table === "shift_closings" ? { data: null, error: { code: "42P01", message: "x" } } : { data: [], error: null }));
  assert.deepEqual((await createStatsApi(missing).load(30)).closings, []);
  const broken = fakeClient(() => ({ data: null, error: { code: "500", message: "caiu" } }));
  await assert.rejects(createStatsApi(broken).load(30));
});

test("indicadores: retiradas abertas lidas à parte (sempre todas) e aviso quando o período bate no limite", async () => {
  const c = fakeClient((q) => {
    const open = q.ops.some(([k, col]) => k === "is" && col === "returned_at");
    const many = q.table === "tool_checkouts" && !open;
    return { data: many ? Array.from({ length: 1000 }, (_, i) => ({ i })) : open ? [{ aberta: 1 }] : [], error: null };
  });
  const res = await createStatsApi(c).load(30);
  assert.equal(res.checkouts.length, 1001);
  assert.equal(res.truncated, true);
  const period = c.calls.find((q) => q.table === "tool_checkouts" && !q.ops.some(([k]) => k === "is"));
  assert.ok(period.ops.some(([k]) => k === "order"), "período ordenado: o corte tira as mais antigas");
  assert.ok(period.ops.some(([k, col]) => k === "not" && col === "returned_at"), "o período não repete as abertas");
});
