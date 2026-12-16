// Tela de carregamento da abertura: some quando tudo que começou a carregar terminou e ficou quieto
// um instante (uma carga costuma puxar outra logo atrás), ou depois de MAX_MS (nunca prende ninguém).
export const QUIET_MS = 200;
export const MAX_MS = 8000;

export const bootDone = ({ started, done, elapsedMs, quietMs }) => elapsedMs >= MAX_MS || (done >= started && quietMs >= QUIET_MS);

// Fração carregada para a barra; `prev`: o que já mostrava (chegar carga nova não faz a barra recuar).
export const bootProgress = ({ started, done }, prev = 0) => Math.max(prev, started ? done / started : 0);
