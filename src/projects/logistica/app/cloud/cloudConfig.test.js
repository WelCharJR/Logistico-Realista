import test from "node:test";
import assert from "node:assert/strict";
import { cloudConfig } from "./cloudConfig.js";

test("configuração da nuvem: só com as duas variáveis", () => {
  assert.equal(cloudConfig({}), null);
  assert.equal(cloudConfig({ VITE_SUPABASE_URL: "https://x.supabase.co" }), null);
  assert.equal(cloudConfig({ VITE_SUPABASE_ANON_KEY: "k" }), null);
  assert.equal(cloudConfig({ VITE_SUPABASE_URL: " ", VITE_SUPABASE_ANON_KEY: "k" }), null);
  assert.deepEqual(cloudConfig({ VITE_SUPABASE_URL: "https://x.supabase.co", VITE_SUPABASE_ANON_KEY: "k" }), { url: "https://x.supabase.co", key: "k" });
  assert.equal(cloudConfig(undefined), null, "sem import.meta.env (testes, node)");
});
