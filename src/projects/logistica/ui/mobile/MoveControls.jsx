import { useRef } from "react";
import { Check, RotateCw, X } from "lucide-react";
import { useAnchor } from "./useAnchor.js";
import { canConfirm } from "../../domain/hangar/tapMove.js";

// Controles do mover (estilo Sims), presos ao móvel: girar 90°, ✓ Pronto e ✕ Cancelar.
// Antes de arrastar: "Arraste o móvel"; lugar inválido: "Não cabe aqui" e o ✓ desligado.
export default function MoveControls({ screenOfRef, state, onRotate, onConfirm, onCancel }) {
  const ref = useRef(null);
  useAnchor(ref, screenOfRef, state.id);
  const hint = state.problem ? "Não cabe aqui" : state.phase === "aim" ? (state.kind === "area" ? "Arraste a área" : "Arraste o móvel") : null;
  return (
    <div className="log-m-move" ref={ref} role="toolbar" aria-label="Mover">
      {hint && <p className={state.problem ? "bad" : ""}>{hint}</p>}
      <div>
        {state.kind !== "area" && (
          <button onClick={onRotate} aria-label="Girar 90°">
            <RotateCw size={20} />
          </button>
        )}
        <button className="ok" onClick={onConfirm} disabled={!canConfirm(state)} aria-label="Pronto">
          <Check size={22} />
        </button>
        <button onClick={onCancel} aria-label="Cancelar">
          <X size={20} />
        </button>
      </div>
    </div>
  );
}
