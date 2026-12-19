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

test("lista: todas as abertas sem corte e, à parte, as devolvidas recentes (mais novas primeiro)", async () => {
  const c = fakeClient((q) => ({ data: q.ops.some(([k]) => k === "is") ? [{ id: "aberta" }] : [{ id: "devolvida" }], error: null }));
  assert.deepEqual(await createCheckoutApi(c).list(), [{ id: "aberta" }, { id: "devolvida" }]);
  assert.equal(c.calls.length, 2);
  const [open, past] = c.calls.map((q) => q.ops);
  for (const q of [open, past]) assert.deepEqual(q.find(([k]) => k === "eq"), ["eq", "factory_id", "main"]);
  assert.deepEqual(open.find(([k]) => k === "is"), ["is", "returned_at", null]);
  assert.ok(!open.some(([k]) => k === "limit" || k === "or"), "abertas sem limite");
  assert.deepEqual(past.find(([k]) => k === "not"), ["not", "returned_at", "is", null]);
  assert.equal(past.find(([k]) => k === "gte")[1], "returned_at");
  assert.deepEqual(past.find(([k]) => k === "order"), ["order", "returned_at", { ascending: false }]);
  assert.ok(past.some(([k]) => k === "limit"));
});

test("lista, retirar e devolver leem de quem é a chapinha emprestada", async () => {
  const c = fakeClient({ data: [{ id: "r1" }], error: null });
  const api = createCheckoutApi(c);
  await Promise.all([api.list(), api.take({}), api.giveBack("r1")]);
  assert.equal(c.calls.length, 4);
  for (const q of c.calls) assert.match(q.ops.find(([k]) => k === "select")[1], /\bbadge_owner_name\b/);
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

test("toda chamada tem prazo: sem resposta, o botão não fica preso", async () => {
  const c = fakeClient({ data: [{ id: "r1" }], error: null });
  const api = createCheckoutApi(c);
  await api.list();
  await api.take({ building_id: "H-02", cabinet_id: "G-01", tool_id: "1-01" });
  await api.giveBack("r1");
  for (const q of c.calls) assert.ok(q.ops.some(([k, sig]) => k === "abortSignal" && sig instanceof AbortSignal), q.ops.map(([k]) => k).join(","));
});
