import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, RotateCw } from "lucide-react";
import { canConfirm } from "../../domain/hangar/tapMove.js";

const ARROWS = [
  ["left", ArrowLeft, "Para a esquerda"],
  ["up", ArrowUp, "Para cima"],
  ["down", ArrowDown, "Para baixo"],
  ["right", ArrowRight, "Para a direita"],
];

// Barra do "mover por toque" (celular): primeiro pede o toque no chão; depois girar, setas,
// Pronto (desligado se não cabe) e Cancelar.
export default function MoveBar({ state, name, onRotate, onNudge, onConfirm, onCancel }) {
  const aiming = state.phase === "aim";
  const ok = canConfirm(state);
  return (
    <div className="log-move-bar" role="toolbar" aria-label={"Mover " + name}>
      <p className={state.problem ? "bad" : ""}>{aiming ? "Toque no chão onde ele está agora" : state.problem ? "Não cabe aqui" : "Ajuste e toque em Pronto"}</p>
      {!aiming && (
        <div className="log-move-keys">
          <button className="log-icon-btn" onClick={onRotate} aria-label="Girar 90°">
            <RotateCw size={18} />
          </button>
          {ARROWS.map(([dir, Icon, label]) => (
            <button key={dir} className="log-icon-btn" onClick={() => onNudge(dir)} aria-label={label}>
              <Icon size={18} />
            </button>
          ))}
        </div>
      )}
      <div className="log-move-actions">
        <button className="log-btn ghost" onClick={onCancel}>
          Cancelar
        </button>
        {!aiming && (
          <button className="log-btn primary" onClick={onConfirm} disabled={!ok}>
            <Check size={16} /> Pronto
          </button>
        )}
      </div>
    </div>
  );
}
