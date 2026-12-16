import test from "node:test";
import assert from "node:assert/strict";
import { createClosingApi } from "./closingApi.js";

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

test("fechamentos: os mais novos do hangar primeiro; sem a tabela criada = null (sem aviso)", async () => {
  const c = fakeClient({ data: [{ id: "1" }], error: null });
  assert.deepEqual(await createClosingApi(c).list("H-02"), [{ id: "1" }]);
  const q = c.calls[0];
  assert.equal(q.table, "shift_closings");
  assert.ok(q.ops.some((o) => o[0] === "eq" && o[1] === "building_id" && o[2] === "H-02"));
  assert.deepEqual(q.ops.find(([k]) => k === "order"), ["order", "closed_at", { ascending: false }]);
  assert.ok(q.ops.some(([k]) => k === "limit"));
  assert.equal(await createClosingApi(fakeClient({ data: null, error: { code: "PGRST205", message: "x" } })).list("H-02"), null);
});

test("fechar: grava com a fábrica; sem permissão = denied; sem conexão = erro", async () => {
  const c = fakeClient({ data: { id: "9" }, error: null });
  assert.deepEqual(await createClosingApi(c).close({ building_id: "H-01" }), { ok: true, row: { id: "9" } });
  assert.deepEqual(c.calls[0].ops.find(([k]) => k === "insert")[1], { building_id: "H-01", factory_id: "main" });
  assert.deepEqual(await createClosingApi(fakeClient({ data: null, error: { code: "42501", message: "rls" } })).close({}), { denied: true });
  await assert.rejects(createClosingApi(fakeClient({ data: null, error: { code: "500", message: "caiu" } })).close({}));
});
