// Posição do mouse enquanto se desenha (na tela e no chão: a mira com as coordenadas). Fica fora do
// estado do React: cada movimento re-renderizava a tela inteira do hangar; agora só a mira assina.
const same = (a, b) => a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.z === b.z);
export function createCursorStore() {
  let value = null;
  const listeners = new Set();
  return {
    get: () => value,
    set(next) {
      if (typeof next === "function") next = next(value); // como o setState
      if (same(next, value)) return;
      value = next;
      listeners.forEach((fn) => fn());
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
