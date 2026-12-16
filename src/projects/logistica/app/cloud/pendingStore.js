// Pendentes e revisões conhecidas da sincronização, guardados no navegador para sobreviver a recarregar.
export const PENDING_KEY = "logistica-nuvem-pendentes";

export function readPending(storage) {
  try {
    return JSON.parse(storage?.getItem(PENDING_KEY)) || {};
  } catch {
    return {};
  }
}

// A versão de partida (base) não vai: duplicaria a fábrica no pouco espaço do navegador. Ao abrir de
// novo, ela é recuperada da nuvem se a revisão ainda for a mesma (cloudSync, recoverBase).
export function writePending(storage, pending, revs) {
  try {
    const light = [...pending].map(([id, { base: _base, ...p }]) => [id, p]);
    storage?.setItem(PENDING_KEY, JSON.stringify({ pending: Object.fromEntries(light), revs: Object.fromEntries(revs) }));
  } catch {
    /* navegador sem armazenamento: os pendentes valem só nesta sessão */
  }
}

// Pendente sem versão de partida (feito antes da primeira leitura, ou vindo do navegador): se a nuvem
// ainda está na revisão de que ele partiu, a versão de partida é a que a nuvem tem.
export function recoverBase(p, remote) {
  if (p && p.base === undefined && p.baseRev != null && remote?.rev === p.baseRev) p.base = remote.data;
}
