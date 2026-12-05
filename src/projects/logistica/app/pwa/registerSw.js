// Registro do service worker (só no build de produção). Avisa por onUpdate quando uma versão nova
// terminou de baixar e está esperando; apply() pede para ela assumir e recarrega UMA vez, só depois
// que a pessoa tocou em "Atualizar" (nunca sozinho no meio de uma edição). Voltar para o app
// (aba visível de novo) procura versão nova. nav/doc vêm de fora para os testes.
export async function registerSw({ nav = globalThis.navigator, doc = globalThis.document, prod, onUpdate, reload = () => globalThis.location.reload() }) {
  if (!prod || !nav?.serviceWorker) return null;
  const sw = nav.serviceWorker;
  let reg;
  try {
    reg = await sw.register("./sw.js", { scope: "./" });
  } catch {
    return null; // sem worker o app segue funcionando com internet
  }
  const announce = () => reg.waiting && sw.controller && onUpdate();
  announce();
  reg.addEventListener("updatefound", () => {
    const w = reg.installing;
    w?.addEventListener("statechange", () => w.state === "installed" && announce());
  });
  doc?.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "visible") Promise.resolve(reg.update()).catch(() => {});
  });
  let reloading = false;
  return {
    apply() {
      if (!reg.waiting) return;
      sw.addEventListener("controllerchange", () => {
        if (reloading) return;
        reloading = true;
        reload();
      });
      reg.waiting.postMessage({ type: "SKIP_WAITING" });
    },
  };
}

// Pede ao navegador para não apagar a cópia local e as mudanças guardadas quando falta espaço.
export async function requestPersist(nav = globalThis.navigator) {
  try {
    return (await nav?.storage?.persist?.()) === true;
  } catch {
    return false;
  }
}
