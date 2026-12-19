import test from "node:test";
import assert from "node:assert/strict";
import { batchNotice, giveBackBatch, takeBatch } from "./checkoutBatch.js";

const row = (tool, extra = {}) => ({ id: "r" + tool, building_id: "H-02", cabinet_id: "G-01", tool_id: tool, tool_label: "FER-" + tool, taken_by: "u1", taken_by_name: "Wel", taken_at: "2026-12-18T12:00:00Z", returned_at: null, returned_by: null, ...extra });
const fields = ["1", "2", "3"].map((t) => ({ building_id: "H-02", cabinet_id: "G-01", tool_id: t, tool_label: "FER-" + t }));
const outs = ["1", "2", "3"].map((t) => ({ id: "r" + t, key: "H-02|G-01|" + t, toolLabel: "FER-" + t }));
// api falsa: resposta por ferramenta (Error = a chamada falha) e a lista que o servidor devolve
function api(answers, list = []) {
  const calls = { list: 0 };
  const answer = async (k) => {
    const a = answers[k];
    if (a instanceof Error) throw a;
    return a;
  };
  return { calls, take: (f) => answer(f.tool_id), giveBack: (id) => answer(id.slice(1)), list: async () => (calls.list++, list instanceof Error ? Promise.reject(list) : list) };
}
const net = new Error("Failed to fetch");
const statuses = (r) => r.results.map((x) => x.status);

test("levar: uma recusada não derruba as outras, e diz quem levou", async () => {
  const a = api({ 1: { ok: true, row: row("1") }, 2: { exists: true }, 3: net }, [row("2", { taken_by: "u2", taken_by_name: "Ana" })]);
  const r = await takeBatch(a, fields, { uid: "u1" });
  assert.deepEqual(statuses(r), ["ok", "taken", "offline"]);
  assert.equal(r.results[1].who, "Ana");
  assert.deepEqual(r.results.map((x) => x.key), ["H-02|G-01|1", "H-02|G-01|2", "H-02|G-01|3"]);
  assert.deepEqual(r.rows.map((x) => x.id), ["r1"]);
});

test("levar: queda sem resposta, mas o servidor gravou: conta como levada", async () => {
  const a = api({ 1: net, 2: { exists: true }, 3: { ok: true, row: row("3") } }, [row("1"), row("2"), row("3")]);
  assert.deepEqual(statuses(await takeBatch(a, fields, { uid: "u1" })), ["ok", "ok", "ok"]);
});

test("a lista é relida uma vez só por lote, e só quando algo não deu certo de primeira", async () => {
  const fine = api({ 1: { ok: true, row: row("1") }, 2: { ok: true, row: row("2") }, 3: { ok: true, row: row("3") } });
  const r = await takeBatch(fine, fields, { uid: "u1" });
  assert.equal(fine.calls.list, 0);
  assert.equal(r.list, null);
  const bad = api({ 1: { exists: true }, 2: { exists: true }, 3: net });
  await takeBatch(bad, fields, { uid: "u1" });
  assert.equal(bad.calls.list, 1);
});

test("recusada e a releitura também cai: não afirma nada (offline)", async () => {
  const a = api({ 1: { exists: true }, 2: { denied: true }, 3: net }, net);
  const r = await takeBatch(a, fields, { uid: "u1" });
  assert.deepEqual(statuses(r), ["offline", "denied", "offline"]);
  assert.equal(r.list, null);
});

test("devolver: já devolvida por mim = ok; por outra pessoa = returned; sem permissão = denied", async () => {
  const back = { returned_at: "2026-12-18T13:00:00Z" };
  const a = api({ 1: { changed: true }, 2: { changed: true }, 3: { denied: true } }, [row("1", { ...back, returned_by: "u1" }), row("2", { ...back, returned_by: "u2" }), row("3")]);
  assert.deepEqual(statuses(await giveBackBatch(a, outs, { uid: "u1" })), ["ok", "returned", "denied"]);
});

test("devolver: nada gravado mas a retirada segue aberta no servidor = sem permissão", async () => {
  const a = api({ 1: { changed: true }, 2: { ok: true, row: row("2", { returned_at: "x" }) }, 3: net }, [row("1"), row("3")]);
  assert.deepEqual(statuses(await giveBackBatch(a, outs, { uid: "u1" })), ["denied", "ok", "offline"]);
});

test("aviso: tudo certo não avisa; mistura diz o que ficou e por quê", () => {
  const ok = { status: "ok", label: "FER-1" };
  assert.equal(batchNotice([ok, ok]), null);
  assert.equal(batchNotice([ok, { status: "taken", who: "Ana", label: "FER-2" }, { status: "offline", label: "FER-3" }]), "FER-2: Ana acabou de retirar. 1 não registrada (sem conexão?).");
  assert.equal(batchNotice([{ status: "offline" }, { status: "offline" }]), "2 não registradas (sem conexão?).");
  assert.equal(batchNotice([ok, { status: "returned", label: "FER-2" }]), "FER-2: já devolvida por outra pessoa.");
  assert.equal(batchNotice([{ status: "denied" }]), "Sem permissão para isso nas retiradas de ferramentas.");
});
