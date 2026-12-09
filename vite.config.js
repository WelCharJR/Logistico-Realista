import { readdirSync, rmdirSync, rmSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import vitePwa from "./scripts/pwa/vitePwa.mjs";

// Os modelos de teste (public/models/_test/, gerados por scripts/make-test-models.mjs) são só de
// desenvolvimento: o Vite copia public/ inteiro, então o build apaga essa pasta do dist no fim.
function dropTestModels() {
  let outDir = "dist";
  return {
    name: "logistico-drop-test-models",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const models = path.join(outDir, "models");
      rmSync(path.join(models, "_test"), { recursive: true, force: true });
      // sem outros modelos, não deixa a pasta vazia no dist
      try {
        if (readdirSync(models).length === 0) rmdirSync(models);
      } catch {
        /* a pasta já não existe ou não está vazia: nada a fazer */
      }
    },
  };
}

// Bibliotecas em pedaços próprios: mudam pouco, então a cada publicação o navegador (e o PWA) só
// baixa de novo o código do app.
const VENDORS = {
  three: "three",
  "@supabase": "supabase",
  react: "react",
  "react-dom": "react",
  scheduler: "react",
  "lucide-react": "icons",
  // janelas (base-ui) e avisos (sonner)
  "@base-ui": "ui",
  "@floating-ui": "ui",
  sonner: "ui",
  "use-sync-external-store": "react",
};
function vendorChunk(id) {
  if (id.includes("/three/examples/")) return undefined; // GLTFLoader etc. continuam sob demanda
  const m = id.match(/node_modules\/((?:@[^/]+)|[^/]+)\//);
  return m ? VENDORS[m[1]] : undefined;
}

export default defineConfig({
  plugins: [react(), dropTestModels(), vitePwa()],
  base: "./",
  build: { rollupOptions: { output: { manualChunks: vendorChunk } } },
});
