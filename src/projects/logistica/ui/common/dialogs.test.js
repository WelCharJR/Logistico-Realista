import test from "node:test";
import assert from "node:assert/strict";
import { cancelAnswer, choiceOn, createDialogStore, fillFields } from "./dialogs.js";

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

test("pergunta com opções: devolve o valor escolhido; cancelar devolve null", async () => {
  const s = createDialogStore();
  const options = [{ value: "levar", label: "Levar agora", tone: "primary" }, { value: "depois", label: "Continuar depois", tone: "ghost" }];
  const a = choiceOn(s, { title: "Antes de sair", options });
  assert.equal(s.current().kind, "choice");
  s.answer("levar");
  assert.equal(await a, "levar");
  const b = choiceOn(s, { title: "Antes de sair", options });
  s.answer(cancelAnswer(s.current()));
  assert.equal(await b, null);
  assert.equal(cancelAnswer({ kind: "text" }), null);
  assert.equal(cancelAnswer({ kind: "confirm" }), false);
});

test("pergunta com campos: o primeiro preenche os que a pessoa ainda não mexeu; cancelar devolve null", () => {
  const fields = [{ key: "a" }, { key: "b" }, { key: "c" }];
  let v = fillFields({}, fields, "a", "An", new Set(["a"]));
  assert.deepEqual(v, { a: "An", b: "An", c: "An" });
  v = fillFields(v, fields, "b", "Bia", new Set(["a", "b"]));
  assert.deepEqual(v, { a: "An", b: "Bia", c: "An" });
  assert.deepEqual(fillFields(v, fields, "a", "Ana", new Set(["a", "b"])), { a: "Ana", b: "Bia", c: "Ana" });
  assert.equal(cancelAnswer({ kind: "fields" }), null);
});
