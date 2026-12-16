import test from "node:test";
import assert from "node:assert/strict";
import { trapTab } from "./focusTrap.js";

test("trapTab: Tab no último volta ao primeiro, Shift+Tab no primeiro vai ao último, no meio segue normal", () => {
  const [a, b, c] = ["a", "b", "c"];
  assert.equal(trapTab([a, b, c], c, false), a);
  assert.equal(trapTab([a, b, c], a, true), c);
  assert.equal(trapTab([a, b, c], b, false), null);
  assert.equal(trapTab([a, b, c], "fora", false), a, "foco fora da janela: volta para dentro");
  assert.equal(trapTab([], "x", false), null);
});
