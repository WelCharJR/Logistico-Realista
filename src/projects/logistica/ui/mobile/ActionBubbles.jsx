import { useEffect, useRef } from "react";
import { bubbleAt } from "../../domain/mobile/bubbles.js";

const TOP = 70; // fim da barra de cima (busca + Ver|Editar), sem contar o notch

// Bolhas de ação presas ao objeto tocado (celular). A posição segue a câmera a cada quadro,
// direto no estilo (sem re-renderizar o React). screenOfRef.current(id) → { x, y, visible }.
export default function ActionBubbles({ screenOfRef, id, actions, onAction }) {
  const ref = useRef(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = ref.current;
      const at = screenOfRef.current?.(id);
      if (el) {
        if (!at || !at.visible) el.style.visibility = "hidden";
        else {
          const box = el.getBoundingClientRect();
          const p = bubbleAt(at, { w: box.width, h: box.height }, { w: window.innerWidth, h: window.innerHeight, top: TOP, bottom: window.innerHeight - 70 });
          el.style.visibility = "visible";
          el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [id, screenOfRef]);
  if (!actions.length) return null;
  return (
    <div className="log-m-bubbles" ref={ref} role="toolbar" aria-label="Ações">
      {actions.map((a) => (
        <button key={a} className={a === "Apagar" ? "danger" : ""} onClick={() => onAction(a)}>
          {a}
        </button>
      ))}
    </div>
  );
}
