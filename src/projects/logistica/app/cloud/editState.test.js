import test from "node:test";
import assert from "node:assert/strict";
import { editState, canEdit } from "./editState.js";

test("quem pode editar", () => {
  assert.equal(editState({ configured: false, session: null, isEditor: false }), "local", "sem nuvem: como sempre");
  assert.equal(editState({ configured: true, session: null, isEditor: false }), "viewer");
  assert.equal(editState({ configured: true, session: { user: {} }, isEditor: true }), "editor");
  assert.equal(editState({ configured: true, session: { user: {} }, isEditor: false }), "not-editor");
  assert.equal(editState({ configured: true, session: { user: {} }, isEditor: null }), "checking", "ainda conferindo a lista");
  assert.deepEqual(["local", "editor", "viewer", "not-editor", "checking"].map(canEdit), [true, true, false, false, false]);
});

test("cloudOpen: só quem entrou lê a nuvem", async () => {
  const { cloudOpen } = await import("./editState.js");
  for (const s of ["editor", "not-editor", "checking"]) assert.equal(cloudOpen(s), true, s);
  assert.equal(cloudOpen("viewer"), false);
  assert.equal(cloudOpen("local"), false);
});

test("closedNow: só a saída (aberta → fechada) limpa a fábrica do aparelho", async () => {
  const { closedNow } = await import("./editState.js");
  assert.equal(closedNow(true, false), true);
  assert.equal(closedNow(false, false), false); // abriu sem login
  assert.equal(closedNow(false, true), false); // entrou
  assert.equal(closedNow(true, true), false);
});
