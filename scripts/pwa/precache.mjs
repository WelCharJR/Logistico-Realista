import { createHash } from "node:crypto";

// O que entra no cache da instalação: o app inteiro do build. Ficam de fora os mapas de código,
// o próprio worker, as texturas (recursos/, guardadas no primeiro uso) e os modelos de teste.
const SKIP = [/\.map$/, /^sw\.js$/, /^recursos\//, /^models\/_test\//];

export function precacheList(paths) {
  return paths
    .map((p) => p.split("\\").join("/"))
    .filter((p) => !SKIP.some((re) => re.test(p)))
    .sort();
}

// Versão do cache: muda quando qualquer arquivo guardado (caminho ou conteúdo) muda.
export function cacheVersion(files) {
  const h = createHash("sha256");
  for (const f of files) h.update(f.path).update("\0").update(f.bytes).update("\0");
  return h.digest("hex").slice(0, 12);
}
