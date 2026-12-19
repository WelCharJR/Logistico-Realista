import { Maximize2, RotateCcw, RotateCw, X } from "lucide-react";
import AreaTag from "./AreaTag.jsx";
import { STATUS, kanbanMaterials, stockText } from "../../domain/stock/stock.js";

const SHOWN = 4;

// Cartão do kanban selecionado: quanto está ocupado e o que tem, com a mesma conta da busca. A caixa
// achada tem a etiqueta dela na cena; aqui o material dela vem primeiro, com o total do kanban.
// Posição e giro são coisa de quem arruma o hangar: só no modo editar.
export default function KanbanCard({ kanban, area, viewOnly, selectedSlotId, onClose, onRename, onRotate, onOpen }) {
  const used = kanban.slots.filter((s) => s.code).length;
  const pct = Math.round((used / kanban.slots.length) * 100);
  const picked = kanban.slots.find((s) => s.id === selectedSlotId)?.code || null;
  const materials = kanbanMaterials(kanban, picked);
  return (
    <aside className="log-card log-detail-card">
      <header>
        <div>
          <span className="log-eyebrow">Kanban <span className="log-code">{kanban.id}</span></span>
          {viewOnly ? (
            <h3>{kanban.name}</h3>
          ) : (
            <input className="log-title-input" maxLength={80} value={kanban.name} onChange={(e) => onRename(kanban.id, e.target.value)} aria-label="Nome do kanban" />
          )}
          <AreaTag area={area} />
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar detalhes">
          <X size={16} />
        </button>
      </header>
      <div className="log-meter">
        <div>
          <span>Caixas ocupadas</span>
          <b>
            {used}/{kanban.slots.length} · {pct}%
          </b>
        </div>
        <span className="log-bar">
          <i style={{ clipPath: `inset(0 ${100 - pct}% 0 0 round 99px)` }} />
        </span>
      </div>
      {!viewOnly && (
        <dl className="log-facts">
          <div>
            <dt>Posição</dt>
            <dd>
              X {kanban.x.toFixed(1)} · Z {kanban.z.toFixed(1)} m
            </dd>
          </div>
          <div>
            <dt>Orientação</dt>
            <dd className="log-rotate">
              <button onClick={() => onRotate(kanban.id, -15)} aria-label="Girar 15 graus para a esquerda">
                <RotateCcw size={14} />
              </button>
              <span>{kanban.rotation || 0}°</span>
              <button onClick={() => onRotate(kanban.id, 15)} aria-label="Girar 15 graus para a direita">
                <RotateCw size={14} />
              </button>
            </dd>
          </div>
        </dl>
      )}
      {materials.length > 0 && (
        <ul className="log-mini-list log-material-list" aria-label={`Materiais do kanban (${materials.length})`}>
          {materials.slice(0, SHOWN).map((m) => (
            <li key={m.code} className={m.code === picked ? "picked" : ""}>
              <i className={"log-stock-dot tone-" + STATUS[m.stock.status].tone} title={STATUS[m.stock.status].label} />
              <span>
                <b>{m.code}</b> {m.name || "Sem descrição"}
                <small>{stockText(m)}</small>
              </span>
            </li>
          ))}
          {materials.length > SHOWN && <li className="log-more">+{materials.length - SHOWN} {materials.length - SHOWN === 1 ? "material" : "materiais"}</li>}
        </ul>
      )}
      <button className="log-btn primary wide" onClick={() => onOpen(kanban.id, selectedSlotId)}>
        <Maximize2 size={15} /> Ampliar e ver caixas
      </button>
    </aside>
  );
}
