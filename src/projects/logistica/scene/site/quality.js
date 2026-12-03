// Níveis de qualidade do pátio e escolha automática pela média do tempo de quadro.
export const QUALITY = {
  padrao: { ao: false, smaa: false, shadowMap: 4096, treeShadows: false, pixelRatio: 1 },
  alto: { ao: true, smaa: true, shadowMap: 4096, treeShadows: false, pixelRatio: 1.5 },
  ultra: { ao: true, smaa: true, shadowMap: 8192, treeShadows: true, pixelRatio: 2 },
};
export const QUALITY_ORDER = ["padrao", "alto", "ultra"];
export const QUALITY_KEY = "logistico:qualidade";
const SLOW_MS = 22;
const FAST_MS = 10;
const DEFAULT = { level: "alto", manual: false };

export function pickLevel(level, avgMs) {
  const i = QUALITY_ORDER.indexOf(level);
  if (avgMs > SLOW_MS) return QUALITY_ORDER[Math.max(0, i - 1)];
  if (avgMs < FAST_MS && level === "alto") return "ultra";
  return level;
}

export function readQuality(storage) {
  try {
    const v = JSON.parse(storage?.getItem(QUALITY_KEY) ?? "null");
    if (v && QUALITY[v.level]) return { level: v.level, manual: v.manual === true };
  } catch {
    // valor estranho: volta ao automático
  }
  return { ...DEFAULT };
}

export function writeQuality(storage, { level, manual }) {
  try {
    storage?.setItem(QUALITY_KEY, JSON.stringify({ level, manual: !!manual }));
  } catch {
    // armazenamento indisponível: a escolha vale só nesta sessão
  }
}

// Mede a média do tempo de quadro numa janela, depois de ignorar os primeiros quadros (carga,
// compilação de shaders). Devolve a média uma vez quando a janela fecha; reset() mede de novo.
export function createFrameMeter({ windowMs = 2000, skip = 30 } = {}) {
  let skipped = 0;
  let total = 0;
  let frames = 0;
  let done = false;
  return {
    push(dtMs) {
      if (done) return null;
      if (skipped < skip) {
        skipped++;
        return null;
      }
      total += dtMs;
      frames++;
      if (total < windowMs) return null;
      done = true;
      return total / frames;
    },
    reset() {
      skipped = total = frames = 0;
      done = false;
    },
  };
}
