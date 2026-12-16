import { useSyncExternalStore } from "react";

// Mira do desenho: segue o mouse lendo a posição direto da loja (só ela redesenha a cada movimento).
export default function Crosshair({ store, worldStore }) {
  const screen = useSyncExternalStore(store.subscribe, store.get);
  const world = useSyncExternalStore(worldStore.subscribe, worldStore.get);
  if (!screen) return null;
  return (
    <div className="log-crosshair" style={{ left: screen.x, top: screen.y }}>
      <i />
      <span>
        X {world?.x.toFixed(1)} · Z {world?.z.toFixed(1)} m
      </span>
    </div>
  );
}
