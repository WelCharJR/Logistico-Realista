import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { precacheList, cacheVersion } from "./precache.mjs";

const SW_SRC = fileURLToPath(new URL("../../src/pwa/sw.js", import.meta.url));

function walk(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full, base) : [path.relative(base, full)];
  });
}

// Plugin do build: monta dist/sw.js a partir de src/pwa/sw.js com a lista do que guardar na
// instalação (todo o app gerado) e a versão do cache (muda quando algum desses arquivos muda).
export default function vitePwa() {
  let outDir = "dist";
  return {
    name: "logistico-pwa",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const list = precacheList(walk(outDir));
      const version = cacheVersion(list.map((p) => ({ path: p, bytes: readFileSync(path.join(outDir, p)) })));
      const out = await build({
        entryPoints: [SW_SRC],
        bundle: true,
        format: "iife",
        minify: true,
        write: false,
        define: { __PRECACHE__: JSON.stringify(list), __VERSION__: JSON.stringify(version) },
      });
      writeFileSync(path.join(outDir, "sw.js"), out.outputFiles[0].text);
      console.log(`pwa: ${list.length} arquivos, versão ${version}`);
    },
  };
}
