import { useRef } from "react";
import { Crosshair, Move, Package, Pencil, Trash2, Wrench } from "lucide-react";
import { useAnchor } from "./useAnchor.js";

// Ícone e rótulo curto de cada ação (o nome da ação continua o mesmo para quem trata o toque).
const LOOK = {
  "Ver conteúdo": [Package, "Conteúdo"],
  "Ver ferramentas": [Wrench, "Ferramentas"],
  "Ir até": [Crosshair, "Ir até"],
  Mover: [Move, "Mover"],
  Editar: [Pencil, "Editar"],
  Apagar: [Trash2, "Apagar"],
};

// Menu de ações preso ao objeto tocado (celular): cartão com o nome do objeto, ações em colunas
// iguais (ícone + rótulo) e uma setinha apontando para ele. screenOfRef.current(id) → { x, y, visible }.
export default function ActionBubbles({ screenOfRef, id, title, subtitle, actions, onAction }) {
  const ref = useRef(null);
  useAnchor(ref, screenOfRef, id);
  if (!actions.length) return null;
  return (
    <div className="log-m-bubbles" ref={ref}>
      <div className="log-m-bubbles-card" key={id} role="toolbar" aria-label={"Ações de " + title}>
        <header>
          <b>{title}</b>
          {subtitle && <small>{subtitle}</small>}
        </header>
        <div className="log-m-bubbles-actions" style={{ gridTemplateColumns: `repeat(${actions.length}, minmax(64px, 1fr))` }}>
          {actions.map((a) => {
            const [Icon, label] = LOOK[a] || [Package, a];
            return (
              <button key={a} className={a === "Apagar" ? "danger" : ""} onClick={() => onAction(a)}>
                <span className="log-m-bubbles-ico">
                  <Icon size={19} strokeWidth={2.1} />
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <span className="log-m-bubbles-tail" aria-hidden="true" />
    </div>
  );
}
