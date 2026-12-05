import { Check, RotateCw, Undo2, X } from "lucide-react";

// Barra de desenho do celular. Livre: Desfazer ponto, Concluir, Cancelar (+ tipo do caminho).
// Estação pronta: girar, ✓ colocar, ✕.
export default function DrawBar({ draw, points, canFinish, pathType, onPathType, onUndo, onFinish, onCancel, onRotate, onPlace }) {
  if (draw.stage === "preset")
    return (
      <div className="log-m-drawbar" role="toolbar" aria-label="Estação pronta">
        <p>Arraste a cena para posicionar a estação</p>
        <div>
          <button className="log-btn ghost" onClick={() => onRotate(90)}>
            <RotateCw size={18} /> Girar
          </button>
          <button className="log-btn ghost" onClick={onCancel}>
            <X size={18} /> Cancelar
          </button>
          <button className="log-btn primary" onClick={onPlace}>
            <Check size={18} /> Colocar
          </button>
        </div>
      </div>
    );
  return (
    <div className="log-m-drawbar" role="toolbar" aria-label={draw.kind === "path" ? "Desenhar caminho" : "Desenhar área"}>
      <p>{points ? points + (points === 1 ? " ponto" : " pontos") : "Toque no chão para marcar os pontos"}</p>
      {draw.kind === "path" && (
        <div className="log-m-seg" role="group" aria-label="Tipo do caminho">
          <button aria-pressed={pathType === "pedestrian"} onClick={() => onPathType("pedestrian")}>Pessoas</button>
          <button aria-pressed={pathType !== "pedestrian"} onClick={() => onPathType("logistics")}>Empilhadeira</button>
        </div>
      )}
      <div>
        <button className="log-btn ghost" onClick={onUndo} disabled={!points}>
          <Undo2 size={18} /> Desfazer ponto
        </button>
        <button className="log-btn ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button className="log-btn primary" onClick={onFinish} disabled={!canFinish}>
          Concluir
        </button>
      </div>
    </div>
  );
}
