import { useEffect, useRef, useState } from "react";
import { sheetHeights, snapSheet } from "../../domain/mobile/sheet.js";

// Altura da barra do iPhone (env(safe-area-inset-bottom)) medida uma vez com um elemento de prova.
function safeBottom() {
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;visibility:hidden;padding-bottom:env(safe-area-inset-bottom,0px)";
  document.body.appendChild(probe);
  const px = parseFloat(getComputedStyle(probe).paddingBottom) || 0;
  probe.remove();
  return px;
}

const viewportH = () => window.visualViewport?.height || window.innerHeight;

// Folha do celular: se puxa de baixo pela alça/cabeçalho e encaixa em low/mid/full ao soltar.
// snap: "low" | "mid" | "full"; peek: o resumo (sempre visível); hidden: some (rota, mover);
// onHeight(px): altura visível, para a cena centralizar o alvo acima dela.
// lowPx: altura do resumo, se diferente do padrão (a folha do hangar é mais fina).
export default function MobileSheet({ snap, onSnap, peek, hidden = false, onHeight, lowPx = undefined, children }) {
  const [heights, setHeights] = useState(() => sheetHeights(viewportH(), safeBottom(), lowPx));
  const [dragH, setDragH] = useState(null);
  const drag = useRef(null);
  useEffect(() => {
    const safe = safeBottom();
    const update = () => setHeights(sheetHeights(viewportH(), safe, lowPx));
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [lowPx]);
  const height = dragH ?? heights[snap];
  useEffect(() => onHeight?.(hidden ? 0 : height), [hidden, height]); // eslint-disable-line react-hooks/exhaustive-deps

  const onDown = (e) => {
    if (e.button !== 0 || e.target.closest("button, input, select, a")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, from: heights[snap], moved: false, samples: [{ t: e.timeStamp, y: e.clientY }] };
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    if (Math.abs(e.clientY - d.y) > 6) d.moved = true;
    if (!d.moved) return;
    d.samples = [...d.samples.filter((s) => e.timeStamp - s.t < 80), { t: e.timeStamp, y: e.clientY }];
    setDragH(Math.min(heights.full, Math.max(heights.low * 0.6, d.from - (e.clientY - d.y))));
  };
  const onUp = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      if (snap === "low") onSnap("mid"); // tocar no resumo abre a folha
      return;
    }
    const first = d.samples[0];
    const dt = e.timeStamp - first.t;
    const velocity = dt > 0 ? (first.y - e.clientY) / dt : 0; // > 0: subiu
    onSnap(snapSheet(heights, d.from - (e.clientY - d.y), velocity));
    setDragH(null);
  };

  return (
    <section className={"log-sheet" + (hidden ? " hidden" : "") + (dragH !== null ? " dragging" : "")} data-snap={snap} style={{ height }} aria-hidden={hidden || undefined} inert={hidden ? "" : undefined}>
      <div className="log-sheet-head" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => ((drag.current = null), setDragH(null))}>
        <span className="log-sheet-grab" aria-hidden="true" />
        {peek}
      </div>
      <div className="log-sheet-body">{children}</div>
    </section>
  );
}
