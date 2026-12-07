import test from "node:test";
import assert from "node:assert/strict";
import { isTypingTarget } from "./typing.js";

test("campo de texto conta como digitando; controles e vazio não", () => {
  assert.equal(isTypingTarget({ tagName: "INPUT", type: "text" }), true);
  assert.equal(isTypingTarget({ tagName: "TEXTAREA" }), true);
  assert.equal(isTypingTarget({ tagName: "SELECT" }), true);
  assert.equal(isTypingTarget({ tagName: "DIV", isContentEditable: true }), true);
  for (const type of ["range", "checkbox", "radio", "button"]) assert.equal(isTypingTarget({ tagName: "INPUT", type }), false, type);
  assert.equal(isTypingTarget({ tagName: "BUTTON" }), false);
  assert.equal(isTypingTarget(null), false);
  assert.equal(isTypingTarget(window_like()), false);
});
const window_like = () => ({});
