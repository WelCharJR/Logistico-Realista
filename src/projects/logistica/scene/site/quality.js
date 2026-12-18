// Níveis de qualidade do pátio e escolha automática pela média do tempo de quadro.
// pixelRatio é o teto (a tela manda até ele); supersample: usa o teto mesmo em tela 1×.
export const QUALITY = {
  padrao: { ao: false, smaa: false, shadowMap: 2048, treeShadows: false, grassBlades: false, pixelRatio: 1.5 }, // placa integrada: menos pixels e sombra menor
  alto: { ao: true, smaa: true, shadowMap: 4096, treeShadows: false, grassBlades: true, pixelRatio: 2 },
  // 4096 também no ultra: com as árvores balançando o mapa é redesenhado a cada quadro, e acima de
  // 4096 a RX 6750 XT despenca (8192: 23 ms por quadro; 6144: 17 ms; 4096: 8 ms)
  ultra: { ao: true, smaa: true, shadowMap: 4096, treeShadows: true, grassBlades: true, pixelRatio: 2, supersample: true },
};
export const QUALITY_ORDER = ["padrao", "alto", "ultra"];
export const QUALITY_KEY = "logistico:qualidade";
export const isLevel = (level) => QUALITY_ORDER.includes(level);
const SLOW_MS = 22;
// quadros presos no vsync de 60 Hz (~16,7 ms) contam como rápidos: o tempo medido é o do rAF
const FAST_MS = 18;
const DEFAULT = { level: "alto", manual: false };

export function pickLevel(level, avgMs) {
  const i = QUALITY_ORDER.indexOf(level);
  if (avgMs > SLOW_MS) return QUALITY_ORDER[Math.max(0, i - 1)];
  if (avgMs < FAST_MS) return QUALITY_ORDER[Math.min(QUALITY_ORDER.length - 1, i + 1)];
  return level;
}

export function readQuality(storage) {
  try {
    const v = JSON.parse(storage?.getItem(QUALITY_KEY) ?? "null");
    // só a escolha manual vale entre aberturas; o automático recomeça do alto e mede de novo
    if (v?.manual === true && isLevel(v.level)) return { level: v.level, manual: true };
  } catch {
    // valor estranho: volta ao automático
  }
  return { ...DEFAULT };
}

// Último nível em que o pátio rodou (manual ou automático); sem nada gravado, o alto. Serve ao
// pátio em volta do hangar, que não mede quadro: segue o que o pátio achou desta máquina.
export function lastLevel(storage) {
  try {
    const v = JSON.parse(storage?.getItem(QUALITY_KEY) ?? "null");
    if (isLevel(v?.level)) return v.level;
  } catch {
    // valor estranho: alto
  }
  return DEFAULT.level;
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
