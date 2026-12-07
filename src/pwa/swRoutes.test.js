import test from "node:test";
import assert from "node:assert/strict";
import { routeFor, shouldStore } from "./swRoutes.js";

const O = "https://app.test";
const get = (url, mode = "cors") => ({ method: "GET", mode, url });

test("POST e nuvem (Supabase) nunca passam pelo cache", () => {
  assert.equal(routeFor({ method: "POST", mode: "cors", url: O + "/x" }, O), "bypass");
  assert.equal(routeFor(get("https://abc.supabase.co/rest/v1/building"), O), "bypass");
});

test("fontes do Google: cache que se atualiza ao fundo", () => {
  assert.equal(routeFor(get("https://fonts.googleapis.com/css2?family=Inter"), O), "swr");
  assert.equal(routeFor(get("https://fonts.gstatic.com/s/inter/x.woff2"), O), "swr");
});

test("navegação (inclusive volta do login com query/hash) recebe o app guardado", () => {
  assert.equal(routeFor(get(O + "/", "navigate"), O), "shell");
  assert.equal(routeFor(get(O + "/?celular=1", "navigate"), O), "shell");
  assert.equal(routeFor(get(O + "/?code=abc", "navigate"), O), "shell");
});

test("arquivos do próprio site: cache primeiro; o worker em si, nunca", () => {
  assert.equal(routeFor(get(O + "/assets/index-abc.js"), O), "cache-first");
  assert.equal(routeFor(get(O + "/recursos/parede/cor.jpg"), O), "cache-first");
  assert.equal(routeFor(get(O + "/sw.js"), O), "bypass");
});

test("só guarda respostas boas (um 404 não vira erro permanente offline)", () => {
  assert.equal(shouldStore({ ok: true, type: "basic" }), true);
  assert.equal(shouldStore({ ok: false, status: 404, type: "basic" }), false);
  assert.equal(shouldStore({ ok: false, type: "opaque" }), false);
  assert.equal(shouldStore(null), false);
});

test("modelos de peças cadastrados (depósito público part-models): cache próprio", () => {
  assert.equal(routeFor(get("https://abc.supabase.co/storage/v1/object/public/part-models/AN960-10-1.glb"), O), "models");
  assert.equal(routeFor(get("https://abc.supabase.co/rest/v1/part_models?select=*"), O), "bypass");
  assert.equal(routeFor(get("https://abc.supabase.co/storage/v1/object/public/outro/x.glb"), O), "bypass");
});
