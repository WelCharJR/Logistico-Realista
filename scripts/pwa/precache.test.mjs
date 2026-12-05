import test from "node:test";
import assert from "node:assert/strict";
import { precacheList, cacheVersion } from "./precache.mjs";

test("lista guardada: o app, sem mapas, worker, texturas nem modelos de teste", () => {
  const all = ["index.html", "assets/a.js", "assets/a.js.map", "sw.js", "recursos/grama/cor.jpg", "recursos/recursos-instalados.json", "models/_test/x.glb", "manifest.webmanifest", "icons\\icon-192.png"];
  assert.deepEqual(precacheList(all), ["assets/a.js", "icons/icon-192.png", "index.html", "manifest.webmanifest"]);
});

test("versão do cache: 12 hex, estável e sensível a conteúdo e caminho", () => {
  const f = (p, s) => ({ path: p, bytes: new TextEncoder().encode(s) });
  const v = cacheVersion([f("a.js", "x"), f("index.html", "y")]);
  assert.match(v, /^[0-9a-f]{12}$/);
  assert.equal(cacheVersion([f("a.js", "x"), f("index.html", "y")]), v);
  assert.notEqual(cacheVersion([f("a.js", "x"), f("index.html", "z")]), v);
  assert.notEqual(cacheVersion([f("b.js", "x"), f("index.html", "y")]), v);
});
