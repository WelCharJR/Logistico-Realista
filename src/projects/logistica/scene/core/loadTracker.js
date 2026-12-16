// Contador do que a cena está carregando (texturas, céu, árvores, modelos): a tela de carregamento
// da abertura (app/BootLoading) espera ele ficar quieto. Falha também conta como terminado.
export function createLoadTracker() {
  const listeners = new Set();
  let started = 0, done = 0;
  const emit = () => listeners.forEach((fn) => fn());
  return {
    track(promise) {
      started++;
      emit();
      const finish = () => (done++, emit());
      Promise.resolve(promise).then(finish, finish);
      return promise;
    },
    get: () => ({ started, done }),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export const loadTracker = createLoadTracker();
export const trackLoad = (promise) => loadTracker.track(promise);

// A cena 3D (hangar ou pátio) já foi criada: antes disso, "nada carregando" não quer dizer pronto.
let sceneStarted = false;
export const markScene = () => {
  sceneStarted = true;
  loadTracker.track(Promise.resolve()); // avisa quem espera (conta como mudança)
};
export const hasScene = () => sceneStarted;

// A tela de carregamento ainda cobre a cena: a abertura do hangar espera ela sair (senão tocaria escondida).
let booting = false;
export const setBooting = (value) => (booting = value);
export const isBooting = () => booting;
