// Estado da nuvem em palavras (null = app sem nuvem). tone: "ok" (verde) | "busy" (azul, enviando)
// | "warn" (amarelo, sem internet) | "alert" (vermelho, conflito).
// text: frase completa (lista do chip, aria-label, title) · short: palavra sempre visível no chip
// do celular · bar: texto da barra de cima do PC.
export function syncLabel({ status = null, pending = 0, conflict = false } = {}) {
  if (!status) return null;
  if (status === "locked") return { tone: "warn", text: "Entre para ver a fábrica compartilhada", short: "Entrar", bar: "Entre para ver a fábrica" };
  if (conflict) return { tone: "alert", text: "Conflito: backup baixado", short: "Conflito", bar: "Conflito: backup baixado" };
  if (status === "saving") return { tone: "busy", text: "Enviando…", short: "Enviando…", bar: "Enviando…" };
  if (status === "offline") {
    const n = pending || 0;
    const kept = n === 0 ? "tudo salvo aqui" : n === 1 ? "1 mudança guardada" : `${n} mudanças guardadas`;
    return {
      tone: "warn",
      text: `Sem internet · ${kept}`,
      short: n ? `Offline · ${n}` : "Offline",
      bar: n ? `Offline · ${n} ${n === 1 ? "guardada" : "guardadas"}` : "Offline",
    };
  }
  return { tone: "ok", text: "Sincronizado", short: "Online", bar: "Online" };
}
