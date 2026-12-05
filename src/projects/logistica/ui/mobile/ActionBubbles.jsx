import { useRef } from "react";
import { useAnchor } from "./useAnchor.js";

// Bolhas de ação presas ao objeto tocado (celular). screenOfRef.current(id) → { x, y, visible }.
export default function ActionBubbles({ screenOfRef, id, actions, onAction }) {
  const ref = useRef(null);
  useAnchor(ref, screenOfRef, id);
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
