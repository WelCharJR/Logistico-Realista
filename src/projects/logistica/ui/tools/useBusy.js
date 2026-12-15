import { useRef, useState } from "react";

// Uma ação por vez: o segundo toque (clique duplo) enquanto a primeira não respondeu é ignorado.
// O estado desabilita o botão; a trava em ref vale já no mesmo instante (antes de renderizar).
export function useBusy() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async (fn) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await fn();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return [busy, run];
}
