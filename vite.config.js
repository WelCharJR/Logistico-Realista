import { readdirSync, rmdirSync, rmSync } from "node:fs";
import path from "node:path";
import { defineConfig, loadEnv } from "vite";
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

// Só estas variáveis VITE_ vão para o navegador. O e-mail do dono (VITE_DEV_EMAIL) fica de fora:
// o código que lê import.meta.env inteiro (import.meta.env?.X) faz o Vite copiar o objeto todo para
// o site publicado. Ele chega só no modo de desenvolvimento, por __DEV_EMAIL__.
export const PUBLIC_ENV = ["VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY", "VITE_PERF"];

export default defineConfig(({ mode }) => ({
  plugins: [react(), dropTestModels(), vitePwa()],
  base: "./",
  envPrefix: PUBLIC_ENV,
  define: { __DEV_EMAIL__: JSON.stringify(mode === "development" ? loadEnv(mode, process.cwd(), "VITE_").VITE_DEV_EMAIL || "" : "") },
  build: { rollupOptions: { output: { manualChunks: vendorChunk } } },
}));
