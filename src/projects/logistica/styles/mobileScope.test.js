import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// O layout de celular é só da tela do hangar (.log-phone); o pátio (.log-yard) fica como era.
test("regras do 18-mobile.css dentro do @media só valem para .log-phone", () => {
  const css = readFileSync(new URL("./18-mobile.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const body = css.slice(css.indexOf("@media"));
  const selectors = [...body.matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1].trim()).filter((s) => !s.startsWith("@media"));
  assert.ok(selectors.length > 5);
  for (const sel of selectors) for (const part of sel.split(",")) assert.match(part.trim(), /^\.log-phone\b/, part.trim());
});
