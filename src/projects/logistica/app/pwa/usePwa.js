import { useEffect, useRef, useState } from "react";
import { registerSw, requestPersist } from "./registerSw.js";

// App instalável: registra o service worker (só em produção), pede armazenamento persistente e
// guarda se há versão nova esperando. applyUpdate() só roda quando a pessoa toca em "Atualizar".
export function usePwa() {
  const [updateReady, setUpdateReady] = useState(false);
  const apiRef = useRef(null);
  useEffect(() => {
    let alive = true;
    void requestPersist();
    registerSw({ prod: import.meta.env.PROD, onUpdate: () => alive && setUpdateReady(true) }).then((api) => {
      if (alive) apiRef.current = api;
    });
    return () => {
      alive = false;
    };
  }, []);
  return { updateReady, applyUpdate: () => apiRef.current?.apply() };
}
