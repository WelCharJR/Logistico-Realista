// Pendentes e revisões conhecidas da sincronização, guardados no navegador para sobreviver a recarregar.
export const PENDING_KEY = "logistica-nuvem-pendentes";

export function readPending(storage) {
  try {
    return JSON.parse(storage?.getItem(PENDING_KEY)) || {};
  } catch {
    return {};
  }
}

export function writePending(storage, pending, revs) {
  try {
    storage?.setItem(PENDING_KEY, JSON.stringify({ pending: Object.fromEntries(pending), revs: Object.fromEntries(revs) }));
  } catch {
    /* navegador sem armazenamento: os pendentes valem só nesta sessão */
  }
}
