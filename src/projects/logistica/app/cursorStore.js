// Posição do mouse na tela enquanto se desenha (a mira com as coordenadas). Fica fora do estado do
// React: cada movimento re-renderizava a tela inteira do hangar; agora só a mira assina e redesenha.
export function createCursorStore() {
  let value = null;
  const listeners = new Set();
  return {
    get: () => value,
    set(next) {
      if (next === value || (next && value && next.x === value.x && next.y === value.y)) return;
      value = next;
      listeners.forEach((fn) => fn());
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
