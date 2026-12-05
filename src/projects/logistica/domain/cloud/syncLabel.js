// Texto e tom do indicador de sincronização do celular (chip do hangar). null = app sem nuvem.
// tone: "ok" (verde) | "busy" (azul, enviando) | "warn" (amarelo, sem internet) | "alert" (vermelho).
export function syncLabel({ status = null, pending = 0, conflict = false } = {}) {
  if (!status) return null;
  if (conflict) return { tone: "alert", text: "Conflito: backup baixado" };
  if (status === "saving") return { tone: "busy", text: "Enviando…" };
  if (status === "offline") {
    const n = pending || 0;
    const kept = n === 0 ? "tudo salvo aqui" : n === 1 ? "1 mudança guardada" : `${n} mudanças guardadas`;
    return { tone: "warn", text: `Sem internet · ${kept}` };
  }
  return { tone: "ok", text: "Sincronizado" };
}
