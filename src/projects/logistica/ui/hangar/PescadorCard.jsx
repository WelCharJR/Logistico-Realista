import AreaTag from "./AreaTag.jsx";
import { ChevronLeft, ChevronRight, Eraser, Minus, Package, Plus, RotateCcw, RotateCw, Trash2, X } from "lucide-react";
import CheckPartButton from "../parts/CheckPartButton.jsx";
import ReplenishBox from "../replenish/ReplenishBox.jsx";
import { useReplenishCtx } from "../replenish/replenishContext.js";
import { useEffect, useRef, useState } from "react";
import { PESCADOR } from "../../domain/pescador/pescador.js";
import { filledCount } from "../../domain/pescador/pescadorEdits.js";

const SIDES = Array.from({ length: PESCADOR.maxPerSide - PESCADOR.minPerSide + 1 }, (_, i) => PESCADOR.minPerSide + i);

// Nome e código da caixinha: rascunho local, gravado ao sair do campo ou com Enter (gravar a cada
// letra aparava os espaços e não deixava digitar "Arruela lisa"). Sair da tela (clicar noutro objeto
// no 3D desmonta o cartão antes do blur) também grava o que estava digitado.
function CellEditor({ cell, onSave }) {
  const [draft, setDraft] = useState({ name: cell.name, code: cell.code });
  useEffect(() => setDraft({ name: cell.name, code: cell.code }), [cell.id, cell.name, cell.code]);
  const save = () => (draft.name !== cell.name || draft.code !== cell.code) && onSave(draft);
  const latest = useRef(save);
  latest.current = save;
  useEffect(() => () => latest.current(), []);
  const onKey = (e) => e.key === "Enter" && e.currentTarget.blur();
  return (
    <div className="log-pes-editor">
      <label>
        <span>Nome na tampa</span>
        <input value={draft.name} maxLength={80} placeholder="Ex.: Arruela lisa" onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} onBlur={save} onKeyDown={onKey} />
      </label>
      <label>
        <span>Código</span>
        <input value={draft.code} maxLength={40} placeholder="Ex.: AN960-10" autoCapitalize="characters" onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value }))} onBlur={save} onKeyDown={onKey} />
      </label>
      <button className="log-btn ghost" onClick={() => onSave({ name: "", code: "" })} disabled={!cell.name && !cell.code}>
        <Eraser size={15} /> Limpar
      </button>
    </div>
  );
}

// Cartão do armário pescador: lista das caixas (a de cima primeiro, como na pilha); com uma caixa
// aberta, a grade das caixinhas (lado A em cima, lado B embaixo) e o editor da escolhida.
// pes = o que usePescador devolve.
export default function PescadorCard({ pes, viewOnly, onClose, area }) {
  const { pescador, openBox, cellId } = pes;
  const box = openBox && pescador.boxes.find((b) => b.id === openBox.boxId);
  const cell = box?.cells.find((c) => c.id === cellId);
  const total = (b) => 2 * b.perSide; // lados A e B
  const rep = useReplenishCtx();
  const out = rep?.available && rep.activeId ? rep.outFor(rep.activeId) : null;
  const away = (b) => out?.get(`${pescador.id}:${b.id}`);
  return (
    <aside className="log-card log-detail-card log-pes-card">
      <header>
        <div>
          <span className="log-eyebrow">
            Armário pescador <span className="log-code">{pescador.id}</span>
          </span>
          {viewOnly ? (
            <h3>{pescador.name}</h3>
          ) : (
            <input className="log-title-input" maxLength={80} value={pescador.name} onChange={(e) => pes.rename(e.target.value)} aria-label="Nome do armário pescador" />
          )}
          {area !== undefined && <AreaTag area={area} />}
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar armário pescador">
          <X size={16} />
        </button>
      </header>
      {!box ? (
        <>
          <ol className="log-drawer-list">
            {[...pescador.boxes].reverse().map((b) => (
              <li key={b.id}>
                <button onClick={() => pes.openBoxById(b.id)}>
                  <b>Caixa {b.id}</b>
                  <small>
                    {filledCount(b)} de {total(b)} preenchidas · 2 × {b.perSide}
                  </small>
                  {away(b) && <span className={"log-rep-tag is-" + away(b)}>{away(b) === "recolhido" ? "Na logística" : away(b) === "pronto" ? "Cheia, esperando o carrinho" : "No ponto de recolha"}</span>}
                  <ChevronRight size={16} />
                </button>
              </li>
            ))}
          </ol>
          {!viewOnly && (
            <div className="log-cabinet-actions">
              <button className="log-btn" onClick={pes.addBox} title="Pôr uma caixa vazia no topo da pilha">
                <Plus size={15} /> Caixa
              </button>
              <button className="log-btn" onClick={pes.removeTopBox} title="Tirar a caixa de cima da pilha">
                <Minus size={15} /> Caixa de cima
              </button>
              <button className="log-btn" onClick={() => pes.rotate(-15)} title="Girar 15° para a esquerda" aria-label="Girar para a esquerda">
                <RotateCcw size={15} />
              </button>
              <button className="log-btn" onClick={() => pes.rotate(15)} title="Girar 15° para a direita" aria-label="Girar para a direita">
                <RotateCw size={15} />
              </button>
              <button className="log-btn danger" onClick={pes.remove}>
                <Trash2 size={15} /> Remover
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="log-drawer-head">
            <button className="log-btn" onClick={pes.closeBox} title="Fechar a caixa (Esc)">
              <ChevronLeft size={15} /> Caixas
            </button>
            <span>
              <b>Caixa {box.id}</b> <small>{filledCount(box)} de {total(box)} preenchidas</small>
            </span>
            {!viewOnly && (
              <select className="log-pes-format" value={box.perSide} onChange={(e) => pes.setFormat(box.id, Number(e.target.value))} aria-label="Formato da caixa">
                {SIDES.map((n) => (
                  <option key={n} value={n}>
                    2 × {n}
                  </option>
                ))}
              </select>
            )}
          </div>
          <ReplenishBox targetKind="pescador" target={pescador} boxId={box.id} viewOnly={viewOnly} />
          <div className="log-pes-grid" style={{ gridTemplateColumns: `repeat(${box.perSide}, minmax(0, 1fr))` }} role="grid" aria-label={"Caixinhas da caixa " + box.id}>
            {box.cells.map((c) => (
              <button key={c.id} role="gridcell" className={(c.name || c.code ? "filled" : "") + (c.id === cellId ? " selected" : "")} onClick={() => pes.setCellId(c.id === cellId ? null : c.id)} title={[c.id, c.name, c.code].filter(Boolean).join(" · ")}>
                <small>{c.id}</small>
                <b>{c.name || c.code || "vazia"}</b>
                {c.name && c.code && <span className="log-code">{c.code}</span>}
              </button>
            ))}
          </div>
          {cell &&
            (viewOnly ? (
              <p className="log-pes-detail">
                <Package size={15} /> <b>{cell.id}</b> {cell.name || "Sem nome"} {cell.code && <span className="log-code">{cell.code}</span>}
              </p>
            ) : (
              <CellEditor key={cell.id} cell={cell} onSave={(patch) => pes.setCell(box.id, cell.id, patch)} />
            ))}
          {cell && (cell.code || cell.name) && <CheckPartButton code={cell.code} name={cell.name} />}
        </>
      )}
    </aside>
  );
}
