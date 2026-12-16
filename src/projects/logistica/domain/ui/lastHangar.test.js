import test from "node:test";
import assert from "node:assert/strict";
import { LAST_HANGAR_KEY, rememberHangar, startHangar } from "./lastHangar.js";

const mem = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};
const factory = { buildings: [{ id: "H-01", type: "hangar" }, { id: "H-02", type: "hangar" }, { id: "P-01", type: "portaria" }] };

test("lastHangar: guarda e devolve o último hangar em que a pessoa estava", () => {
  const s = mem();
  assert.equal(startHangar(s, factory), null, "primeira vez: nada guardado");
  rememberHangar(s, "H-02");
  assert.equal(s.getItem(LAST_HANGAR_KEY), "H-02");
  assert.equal(startHangar(s, factory), "H-02");
});

test("lastHangar: hangar que não existe mais (ou prédio que não é hangar) é ignorado", () => {
  const s = mem();
  rememberHangar(s, "H-09");
  assert.equal(startHangar(s, factory), null);
  rememberHangar(s, "P-01");
  assert.equal(startHangar(s, factory), null);
});

test("lastHangar: navegador sem armazenamento não quebra", () => {
  const broken = { getItem: () => { throw new Error("bloqueado"); }, setItem: () => { throw new Error("bloqueado"); } };
  assert.doesNotThrow(() => rememberHangar(broken, "H-01"));
  assert.equal(startHangar(broken, factory), null);
  assert.equal(startHangar(null, factory), null);
});
