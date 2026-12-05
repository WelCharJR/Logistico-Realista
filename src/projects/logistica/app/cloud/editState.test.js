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
