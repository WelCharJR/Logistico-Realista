import { useEffect, useRef, useState } from "react";
import LoadingScreen from "../ui/shell/LoadingScreen.jsx";
import { loadTracker, setBooting } from "../scene/core/loadTracker.js";
import { bootDone, bootProgress } from "../domain/ui/bootLoading.js";

const LEAVE_MS = 220;

// Tela de carregamento ao abrir o app: cobre a cena enquanto chegam as telas (código), texturas, céu,
// árvores e modelos (tudo que passa por loadTracker) e some sozinha quando fica quieto. Uma vez só
// por abertura; a abertura do hangar (introAnimation) espera ela sair para tocar à vista.
export default function BootLoading({ where }) {
  const [state, setState] = useState("on"); // on | leaving | off
  const [progress, setProgress] = useState(0);
  const since = useRef(performance.now());
  const lastChange = useRef(performance.now());
  if (state === "on") setBooting(true);
  useEffect(() => {
    if (state !== "on") return;
    const off = loadTracker.subscribe(() => {
      lastChange.current = performance.now();
      setProgress((p) => bootProgress(loadTracker.get(), p));
    });
    const tick = setInterval(() => {
      const now = performance.now();
      if (!bootDone({ ...loadTracker.get(), elapsedMs: now - since.current, quietMs: now - lastChange.current })) return;
      setBooting(false);
      setProgress(1);
      setState("leaving");
    }, 50);
    return () => (off(), clearInterval(tick));
  }, [state]);
  useEffect(() => {
    if (state !== "leaving") return;
    const t = setTimeout(() => setState("off"), LEAVE_MS);
    return () => clearTimeout(t);
  }, [state]);
  useEffect(() => () => setBooting(false), []);
  if (state === "off") return null;
  return <LoadingScreen progress={progress} leaving={state === "leaving"} where={where} />;
}
