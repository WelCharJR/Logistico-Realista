import test from "node:test";
import assert from "node:assert/strict";
import { createCursorStore } from "./cursorStore.js";

test("cursorStore: avisa só quem assina e só quando a posição muda (a tela do hangar não redesenha a cada movimento)", () => {
  const store = createCursorStore();
  let calls = 0;
  const off = store.subscribe(() => calls++);
  assert.equal(store.get(), null);
  store.set({ x: 10, y: 20 });
  store.set({ x: 10, y: 20 }); // mesma posição: nada
  assert.equal(calls, 1);
  assert.deepEqual(store.get(), { x: 10, y: 20 });
  store.set(null);
  store.set(null);
  assert.equal(calls, 2);
  off();
  store.set({ x: 1, y: 1 });
  assert.equal(calls, 2);
});
