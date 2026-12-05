import test from "node:test";
import assert from "node:assert/strict";
import { THEME_COLOR, THEME_KEY, otherTheme, pickTheme } from "./theme.js";

test("tema guardado vale; sem guardado (ou inválido) segue o sistema", () => {
  assert.equal(pickTheme({ saved: "dark", systemDark: false }), "dark");
  assert.equal(pickTheme({ saved: "light", systemDark: true }), "light");
  assert.equal(pickTheme({ saved: "azul", systemDark: true }), "dark");
  assert.equal(pickTheme({ saved: null, systemDark: false }), "light");
  assert.equal(pickTheme({ saved: "", systemDark: true }), "dark");
});

test("alternar e as constantes do tema", () => {
  assert.equal(otherTheme("dark"), "light");
  assert.equal(otherTheme("light"), "dark");
  assert.equal(THEME_KEY, "logistico:theme");
  assert.deepEqual(THEME_COLOR, { light: "#fafafa", dark: "#0a0a0b" });
});
