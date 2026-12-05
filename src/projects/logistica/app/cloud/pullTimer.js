// Busca periódica da nuvem com o app aberto: a cada 5 minutos e na hora em que a pessoa volta
// para o app (aba visível de novo). Não busca escondido, sem rede nem por cima de outra busca
// ainda em andamento. pull() é sync.setOnline(true): envia o pendente e depois relê a nuvem.
export const PULL_MS = 300_000;

export const shouldPull = ({ hidden, onLine, inFlight }) => !hidden && onLine && !inFlight;

export function createPullTimer({ pull, doc = globalThis.document, nav = globalThis.navigator, intervalMs = PULL_MS, setInterval = globalThis.setInterval, clearInterval = globalThis.clearInterval }) {
  let inFlight = false;
  let alive = true;
  const run = () => {
    if (!alive || !shouldPull({ hidden: !!doc?.hidden, onLine: nav?.onLine !== false, inFlight })) return;
    inFlight = true;
    let done;
    try {
      done = Promise.resolve(pull());
    } catch {
      done = Promise.resolve();
    }
    done.catch(() => {}).finally(() => (inFlight = false));
  };
  const id = setInterval(run, intervalMs);
  const onVisible = () => !doc.hidden && run();
  doc?.addEventListener("visibilitychange", onVisible);
  return {
    dispose() {
      alive = false;
      clearInterval(id);
      doc?.removeEventListener("visibilitychange", onVisible);
    },
  };
}
