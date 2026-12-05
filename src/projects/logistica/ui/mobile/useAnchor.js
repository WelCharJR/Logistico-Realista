import { useEffect } from "react";
import { bubbleAt } from "../../domain/mobile/bubbles.js";

const TOP = 70; // fim da barra de cima (busca + Ver|Editar)

// Prende um elemento (bolhas, controles do mover) ao objeto na tela: a cada quadro lê
// screenOfRef.current(id) e escreve a posição direto no estilo, sem re-renderizar o React.
export function useAnchor(ref, screenOfRef, id) {
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = ref.current;
      const at = id && screenOfRef.current?.(id);
      if (el) {
        if (!at || !at.visible) el.style.visibility = "hidden";
        else {
          const box = el.getBoundingClientRect();
          const p = bubbleAt(at, { w: box.width, h: box.height }, { w: window.innerWidth, h: window.innerHeight, top: TOP, bottom: window.innerHeight - 70 });
          el.style.visibility = "visible";
          el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
          // a setinha aponta para o objeto: em cima ou embaixo do cartão, na altura certa
          const below = p.below ? "1" : "0";
          if (el.dataset.below !== below) el.dataset.below = below;
          el.style.setProperty("--tail-x", Math.round(Math.min(box.width - 22, Math.max(22, at.x - p.x))) + "px");
        }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [id, screenOfRef]); // eslint-disable-line react-hooks/exhaustive-deps
}
