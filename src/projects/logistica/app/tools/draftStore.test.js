import test from "node:test";
import assert from "node:assert/strict";
import { loadDraft, saveDraft } from "./draftStore.js";

const fake = () => {
  const m = new Map();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};
const A = { cabinetId: "G-01", toolId: "1-01" };

test("guarda por conta e por hangar; vazia apaga a chave", () => {
  const s = fake();
  saveDraft(s, "u1", "H-02", [A]);
  assert.deepEqual(loadDraft(s, "u1", "H-02"), [A]);
  assert.deepEqual(loadDraft(s, "u2", "H-02"), []);
  assert.deepEqual(loadDraft(s, "u1", "H-04"), []);
  saveDraft(s, "u1", "H-02", []);
  assert.equal(s.m.size, 0);
});

test("dado estragado, storage ausente ou que lança: lista vazia, sem erro", () => {
  const s = fake();
  for (const bad of ["{", "null", '{"a":1}', '[1,{"cabinetId":3,"toolId":"x"}]']) {
    s.m.set("logistico:caixa:u1:H-02", bad);
    assert.deepEqual(loadDraft(s, "u1", "H-02"), []);
  }
  assert.deepEqual(loadDraft(null, "u1", "H-02"), []);
  const broken = { getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); } };
  assert.deepEqual(loadDraft(broken, "u1", "H-02"), []);
  assert.doesNotThrow(() => saveDraft(broken, "u1", "H-02", [A]));
});
