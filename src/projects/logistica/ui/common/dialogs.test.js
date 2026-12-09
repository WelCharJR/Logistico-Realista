import test from "node:test";
import assert from "node:assert/strict";
import { createDialogStore } from "./dialogs.js";

test("pergunta vira promessa: confirmar, cancelar e texto", async () => {
  const s = createDialogStore();
  const seen = [];
  s.subscribe((cur) => seen.push(cur?.kind || null));
  const a = s.ask({ kind: "confirm", title: "Apagar?" });
  s.answer(true);
  assert.equal(await a, true);
  const b = s.ask({ kind: "text", title: "Nome", value: "x" });
  s.answer(null);
  assert.equal(await b, null);
  assert.deepEqual(seen, ["confirm", null, "text", null]);
});

test("duas perguntas seguidas esperam na fila, na ordem", async () => {
  const s = createDialogStore();
  const a = s.ask({ kind: "confirm", title: "1" });
  const b = s.ask({ kind: "confirm", title: "2" });
  assert.equal(s.current().title, "1");
  s.answer(false);
  assert.equal(s.current().title, "2");
  s.answer(true);
  assert.deepEqual([await a, await b], [false, true]);
  assert.equal(s.current(), null);
});
