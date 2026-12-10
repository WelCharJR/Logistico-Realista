import { useState } from "react";
import { Check, RotateCcw, RotateCw, Trash2, X } from "lucide-react";
import { BROCARIO, bitText, holeIds, mm } from "../../domain/tools/brocario.js";

// Cartão do brocário: os 12 furos na mesma ordem do 3D (duas fileiras), a medida de cada broca e o
// editor do furo escolhido. Ler mostra "Ø4,8 mm · 120 mm"; editar troca a medida ou tira a broca.
export default function BrocarioCard({ bro, viewOnly, onClose }) {
  const b = bro.brocario;
  const [hole, setHole] = useState(null);
  const [d, setD] = useState("");
  const [l, setL] = useState("");
  const bits = new Map((b.bits || []).map((bit) => [bit.id, bit]));
  const filled = (b.bits || []).filter((bit) => bit.d).length;
  const pick = (id) => {
    const bit = bits.get(id);
    setHole(id);
    setD(bit?.d ? String(bit.d) : "");
    setL(bit?.l ? String(bit.l) : "");
  };
  const save = (e) => {
    e.preventDefault();
    if (bro.setBit(hole, { d: Number(d), l: Number(l) })) setHole(null);
  };
  return (
    <aside className="log-card log-detail-card log-brocario-card">
      <header>
        <div>
          <span className="log-eyebrow">
            Brocário <span className="log-code">{b.id}</span>
          </span>
          {viewOnly ? (
            <h3>{b.name}</h3>
          ) : (
            <input className="log-title-input" maxLength={80} value={b.name} onChange={(e) => bro.rename(e.target.value)} aria-label="Nome do brocário" />
          )}
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar brocário">
          <X size={16} />
        </button>
      </header>
      <p className="log-brocario-hint">
        Brocas em pé nos furos. A etiqueta sob cada furo mostra o diâmetro e o comprimento em mm.
      </p>
      <div className="log-brocario-grid" aria-label="Furos do brocário">
        {holeIds().map((id) => {
          const bit = bits.get(id);
          return (
            <button
              key={id}
              type="button"
              className={"log-brocario-hole" + (bit?.d ? " full" : "") + (hole === id ? " on" : "")}
              onClick={() => !viewOnly && pick(id)}
              disabled={viewOnly}
              aria-pressed={hole === id}
              aria-label={`Furo ${id}: ${bitText(bit?.d, bit?.l)}`}
              title={`Furo ${id}: ${bitText(bit?.d, bit?.l)}`}
            >
              <i aria-hidden="true" />
              <b>{bit?.d ? "Ø" + mm(bit.d) : "—"}</b>
              <small>{bit?.d ? mm(bit.l) + " mm" : "vazio"}</small>
            </button>
          );
        })}
      </div>
      {hole && !viewOnly && (
        <form className="log-brocario-form" onSubmit={save}>
          <b>Furo {hole}</b>
          <label>
            Diâmetro (mm)
            <input type="number" min={BROCARIO.minD} max={BROCARIO.maxD} step="0.1" value={d} onChange={(e) => setD(e.target.value)} autoFocus />
          </label>
          <label>
            Comprimento (mm)
            <input type="number" min={BROCARIO.minL} max={BROCARIO.maxL} step="1" value={l} onChange={(e) => setL(e.target.value)} placeholder={String(BROCARIO.defaultL)} />
          </label>
          <div className="log-brocario-form-actions">
            <button type="submit" className="log-btn primary" disabled={!d}>
              <Check size={15} /> Guardar
            </button>
            <button type="button" className="log-btn ghost" onClick={() => (bro.clearBit(hole), setHole(null), setD(""), setL(""))}>
              Tirar broca
            </button>
            <button type="button" className="log-btn ghost" onClick={() => setHole(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      <div className="log-brocario-foot">
        <small>
          {filled} de {holeIds().length} furos com broca
        </small>
        {!viewOnly && (
          <>
            <button className="log-btn" onClick={() => bro.rotate(-15)} title="Girar 15° para a esquerda">
              <RotateCcw size={15} />
            </button>
            <button className="log-btn" onClick={() => bro.rotate(15)} title="Girar 15° para a direita">
              <RotateCw size={15} />
            </button>
            <button className="log-btn danger" onClick={bro.remove}>
              <Trash2 size={15} /> Remover
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
