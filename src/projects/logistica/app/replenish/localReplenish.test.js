import test from "node:test";
import assert from "node:assert/strict";
import { createLocalReplenish, LOCAL_KEY } from "./localReplenish.js";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m };
};
const row = (o = {}) => ({ building_id: "H-01", target_kind: "kanban", target_id: "K-01", box_id: "A-1", source: "pedido", status: "aberto", period: null, label: "X", ...o });

test("loja local: insere, lista, guarda e atualiza", async () => {
  const storage = memory();
  const store = createLocalReplenish(storage);
  const seen = [];
  store.subscribe((r) => seen.push(r.status));
  const { ok, row: r } = await store.insert(row());
  assert.equal(ok, true);
  assert.equal(r.requested_by, "você");
  assert.ok(r.id && r.created_at);
  assert.equal((await store.update(r.id, { status: "atendido" })).row.status, "atendido");
  assert.deepEqual(seen, ["aberto", "atendido"]);
  assert.equal((await createLocalReplenish(storage).list())[0].status, "atendido");
  assert.ok(storage.m.has(LOCAL_KEY));
});

test("loja local: recorrente repetido no mesmo período não grava de novo", async () => {
  const store = createLocalReplenish(memory());
  const rec = row({ source: "recorrente", period: "2026-W50", status: "atendido" });
  assert.equal((await store.insert(rec)).ok, true);
  assert.deepEqual(await store.insert({ ...rec, status: "cancelado" }), { exists: true });
  assert.equal((await store.update("nao-existe", { status: "x" })).gone, true);
});

test("loja local: armazenamento corrompido vira lista vazia", async () => {
  const storage = memory();
  storage.setItem(LOCAL_KEY, "{lixo");
  assert.deepEqual(await createLocalReplenish(storage).list(), []);
});

test("loja local: update condicionado ao status atual (outro editor já mudou)", async () => {
  const store = createLocalReplenish(memory());
  const { row: r } = await store.insert(row());
  assert.equal((await store.update(r.id, { status: "recolhido" }, { from: "aberto" })).ok, true);
  assert.deepEqual(await store.update(r.id, { status: "cancelado" }, { from: "aberto" }), { changed: true });
});

test("loja local: pronto conta como aberto ao enxugar", async () => {
  const store = createLocalReplenish(memory());
  const { row: r } = await store.insert(row());
  await store.update(r.id, { status: "pronto" });
  for (let i = 0; i < 520; i++) await store.insert(row({ box_id: "B" + i, status: "atendido" }));
  assert.ok((await store.list()).some((x) => x.id === r.id));
});
