// Mudanças remotas seguradas (por prédio): durante um gesto (arrastar, digitar) esperam ele terminar;
// as de um prédio com envio local esperando ficam até o envio sair, que as descarta (drop): o envio
// já confere a revisão e junta com o que está na nuvem.
export function createHeldRemote({ isBusy, isPending, apply, everyMs = 150 }) {
  const held = new Map();
  let timer = null;
  const stop = () => {
    clearInterval(timer);
    timer = null;
  };
  const watch = () => {
    if (timer) return;
    timer = setInterval(() => {
      if (isBusy()) return;
      for (const [id, ev] of [...held]) {
        if (isPending(id)) continue;
        held.delete(id);
        apply(ev);
      }
      if (![...held.keys()].some((id) => !isPending(id))) stop();
    }, everyMs);
  };
  return {
    hold(id, ev) {
      held.set(id, ev);
      watch();
    },
    drop: (id) => held.delete(id),
    dispose: stop,
  };
}
