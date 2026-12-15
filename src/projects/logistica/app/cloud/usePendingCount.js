import { useEffect, useState } from "react";
import { createPullTimer } from "./pullTimer.js";

// Pedidos de acesso esperando (só para administrador): lido ao abrir, ao voltar para a tela, a cada
// 5 min e na hora em que um perfil muda (Realtime).
export function usePendingCount(api, enabled) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!api || !enabled) return void setCount(0);
    let alive = true;
    const read = () => api.pendingCount().then((n) => alive && setCount(n));
    read();
    const timer = createPullTimer({ pull: read });
    const off = api.onChange(read);
    return () => {
      alive = false;
      timer.dispose();
      off();
    };
  }, [api, enabled]);
  return count;
}
