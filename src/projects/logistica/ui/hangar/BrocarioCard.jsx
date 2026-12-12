import { useEffect, useState } from "react";
import { Check, RotateCcw, RotateCw, Trash2, X } from "lucide-react";
import { BIT_STATES, BROCARIO, bitText, holeIds, mm, widthOf } from "../../domain/tools/brocario.js";
import { BIT_TYPES, standardLength, typeOf, wireOf } from "../../domain/tools/bitTypes.js";

const STATES = [[null, "Ok"], ...Object.entries(BIT_STATES)];

// Cartão do brocário: os furos na mesma ordem do 3D (duas fileiras), a medida e a situação de cada
// broca, o editor do furo escolhido, onde ele fica (chão ou em cima de um armário pescador) e o
// tamanho. Ler mostra "Ø4,8 mm · 120 mm"; editar troca a medida, marca faltando/quebrada ou tira.
export default function BrocarioCard({ bro, viewOnly, onClose }) {
  const b = bro.brocario;
  const [hole, setHole] = useState(null);
  const [d, setD] = useState("");
  const [l, setL] = useState("");
  const [t, setT] = useState("jobber");
  const bits = new Map((b.bits || []).map((bit) => [bit.id, bit]));
  const ids = holeIds(b.cols, b.rows);
  const filled = (b.bits || []).filter((bit) => bit.d).length;
  const missing = (b.bits || []).filter((bit) => bit.d && bit.s).length;
  const pick = (id) => {
    const bit = bits.get(id);
    setHole(id);
    setD(bit?.d ? String(bit.d) : "");
    setL(bit?.l ? String(bit.l) : "");
    setT(typeOf(bit?.t));
  };
  // trocou o tipo (ou o diâmetro): se o comprimento era o de catálogo, vem o do novo
  const auto = (nextT, nextD) => {
    const was = d && String(standardLength(t, Number(d)).l);
    if (!l || l === was) setL(nextD ? String(standardLength(nextT, Number(nextD)).l) : "");
  };
  // furo achado pela busca ("broca 4,5"): já vem marcado
  useEffect(() => {
    if (!bro.hint) return;
    pick(bro.hint);
    bro.clearHint?.();
  }, [bro.hint]); // eslint-disable-line react-hooks/exhaustive-deps
  // a broca do furo aberto fica levantada na cena; fechar o cartão a assenta de novo
  useEffect(() => bro.focusHole?.(hole), [hole]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => (bro.focusHole?.(null), bro.peekHole?.(null)), []); // eslint-disable-line react-hooks/exhaustive-deps
  // mudou o tamanho: os números dos furos mudam de lugar (e o aberto pode não existir mais)
  const size = b.cols + "x" + (b.rows ?? BROCARIO.rows);
  const [sizeSeen, setSizeSeen] = useState(size);
  if (sizeSeen !== size) {
    setSizeSeen(size);
    setHole(null);
  }
  const save = (e) => {
    e.preventDefault();
    if (bro.setBit(hole, { d: Number(d), l: Number(l), t })) setHole(null);
  };
  const current = hole && bits.get(hole);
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
      <div className="log-brocario-grid" style={{ "--cols": Math.min(b.cols, 6) }} aria-label="Furos do brocário">
        {ids.map((id) => {
          const bit = bits.get(id);
          const state = bit?.d && bit.s;
          return (
            <button
              key={id}
              type="button"
              className={"log-brocario-hole" + (bit?.d ? " full" : "") + (state ? " " + state : "") + (hole === id ? " on" : "")}
              onClick={() => (hole === id ? setHole(null) : pick(id))}
              onPointerEnter={() => bit?.d && bro.peekHole?.(id)}
              onPointerLeave={() => bro.peekHole?.(null)}
              aria-pressed={hole === id}
              aria-label={`Furo ${id}: ${bitText(bit?.d, bit?.l)}${state ? " · " + BIT_STATES[state] : ""}`}
              title={`Furo ${id}: ${bit?.d ? BIT_TYPES[typeOf(bit.t)].label + " · " : ""}${bitText(bit?.d, bit?.l)}${state ? " · " + BIT_STATES[state] : ""}`}
            >
              <i aria-hidden="true" />
              <b>{bit?.d ? wireOf(bit.d) || "Ø" + mm(bit.d) : "—"}</b>
              <small>{state ? BIT_STATES[state] : bit?.d ? BIT_TYPES[typeOf(bit.t)].label : "vazio"}</small>
            </button>
          );
        })}
      </div>
      {hole && viewOnly && current && (
        <p className="log-brocario-hint">
          Furo {hole}: {current.d ? BIT_TYPES[typeOf(current.t)].label + " (" + BIT_TYPES[typeOf(current.t)].norm + ") · " : ""}
          {bitText(current.d, current.l)}
          {current.s ? " · " + BIT_STATES[current.s] : ""}
        </p>
      )}
      {hole && !viewOnly && (
        <form className="log-brocario-form" onSubmit={save}>
          <b>Furo {hole}</b>
          <label className="log-brocario-type">
            Tipo
            <select value={t} onChange={(e) => (auto(e.target.value, d), setT(e.target.value))}>
              {Object.entries(BIT_TYPES).map(([key, bt]) => (
                <option key={key} value={key}>
                  {bt.label} · {bt.norm}
                </option>
              ))}
            </select>
          </label>
          <div className="log-brocario-sizes">
            <label>
              Diâmetro (mm)
              <input type="number" inputMode="decimal" min={BROCARIO.minD} max={BROCARIO.maxD} step="0.01" value={d} onChange={(e) => (auto(t, e.target.value), setD(e.target.value))} />
            </label>
            <label>
              Comprimento (mm)
              <input type="number" inputMode="numeric" min={BROCARIO.minL} max={BROCARIO.maxL} step="1" value={l} onChange={(e) => setL(e.target.value)} placeholder={d ? String(standardLength(t, Number(d)).l) : ""} />
            </label>
          </div>
          {current?.d && (
            <div className="log-brocario-states" role="radiogroup" aria-label="Situação da broca">
              {STATES.map(([key, label]) => (
                <button key={label} type="button" role="radio" aria-checked={(current.s || null) === key} className={(current.s || null) === key ? "on " + (key || "ok") : ""} onClick={() => bro.setBitState(hole, key)}>
                  {label}
                </button>
              ))}
            </div>
          )}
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
      {!viewOnly && (
        <div className="log-brocario-place">
          <label>
            Onde fica
            <select value={b.on || ""} onChange={(e) => bro.mount(e.target.value || null)}>
              <option value="">No chão</option>
              {bro.pescadores.map((p) => (
                <option key={p.id} value={p.id} disabled={p.busy}>
                  Em cima do {p.id}
                  {p.name ? " · " + p.name : ""}
                  {p.busy ? " (ocupado)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            Furos por fileira
            <select value={b.cols} onChange={(e) => bro.setSize({ cols: Number(e.target.value) })}>
              {BROCARIO.colsOptions.map((c) => (
                <option key={c} value={c}>
                  {c} · {mm(Math.round(widthOf(c) * 100))} cm
                </option>
              ))}
            </select>
          </label>
          <label>
            Fileiras
            <select value={b.rows ?? BROCARIO.rows} onChange={(e) => bro.setSize({ rows: Number(e.target.value) })}>
              {BROCARIO.rowsOptions.map((r) => (
                <option key={r} value={r}>
                  {r} · {r * b.cols} furos
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="log-brocario-foot">
        <small>
          {filled} de {ids.length} com broca{missing ? ` · ${missing} com problema` : ""}
          {viewOnly && b.on ? ` · em cima do ${b.on}` : ""}
        </small>
        {!viewOnly && (
          <>
            {!b.on && (
              <>
                <button className="log-btn" onClick={() => bro.rotate(-15)} title="Girar 15° para a esquerda" aria-label="Girar para a esquerda">
                  <RotateCcw size={15} />
                </button>
                <button className="log-btn" onClick={() => bro.rotate(15)} title="Girar 15° para a direita" aria-label="Girar para a direita">
                  <RotateCw size={15} />
                </button>
              </>
            )}
            <button className="log-btn danger" onClick={bro.remove}>
              <Trash2 size={15} /> Remover
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
