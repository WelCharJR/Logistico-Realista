import AreaTag from "./AreaTag.jsx";
import { useEffect, useRef, useState } from "react";
import { Check, RotateCcw, RotateCw, Trash2, X } from "lucide-react";
import { BIT_STATES, BROCARIO, bitText, holeIds, holePlace, mm, widthOf } from "../../domain/tools/brocario.js";
import { BIT_TYPES, standardLength, typeOf, wireOf } from "../../domain/tools/bitTypes.js";

const STATES = [[null, "Ok"], ...Object.entries(BIT_STATES)];
const sizeLabel = (d) => wireOf(d) || "Ø" + mm(d);

// Cartão do brocário: resumo, a grade de furos (só a medida em cada um) desenhada como a caixa vista
// de frente (as mesmas colunas, a fileira do fundo em cima e a da frente embaixo), o detalhe compacto do furo
// escolhido (situação para todos; tipo, medidas e "tirar broca" só ao editar) e os ajustes da caixa
// (onde fica, tamanho, giro, remover) recolhidos no fim.
export default function BrocarioCard({ bro, viewOnly, onClose, area }) {
  const b = bro.brocario;
  const [hole, setHole] = useState(null);
  const [d, setD] = useState("");
  const [l, setL] = useState("");
  const [t, setT] = useState("jobber");
  const bits = new Map((b.bits || []).map((bit) => [bit.id, bit]));
  const rows = b.rows ?? BROCARIO.rows;
  const ids = holeIds(b.cols, rows);
  // a grade na ordem da caixa vista de frente: fileira do fundo primeiro, a da frente por último
  const shown = Array.from({ length: rows }, (_, i) => ids.slice((rows - 1 - i) * b.cols, (rows - i) * b.cols)).flat();
  const gridRef = useRef(null);
  const filled = (b.bits || []).filter((bit) => bit.d).length;
  const missing = (b.bits || []).filter((bit) => bit.d && bit.s === "falta").length;
  const broken = (b.bits || []).filter((bit) => bit.d && bit.s === "quebrada").length;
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
  // caixa larga (18 por fileira) rola para os lados: o furo aberto (pela busca, inclusive) fica à vista
  useEffect(() => {
    gridRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [hole]);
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
  const cur = current?.d ? current : null;
  const curType = cur ? BIT_TYPES[typeOf(cur.t)] : null;
  const curState = cur?.s || null;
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
          {area !== undefined && <AreaTag area={area} />}
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar brocário">
          <X size={16} />
        </button>
      </header>

      <div className="log-brocario-chips" aria-label="Resumo">
        <span className="log-brocario-chip">
          {filled} de {ids.length} com broca
        </span>
        {missing > 0 && <span className="log-brocario-chip falta">{missing} faltando</span>}
        {broken > 0 && <span className="log-brocario-chip quebrada">{broken} {broken === 1 ? "quebrada" : "quebradas"}</span>}
      </div>

      <div ref={gridRef} className="log-brocario-grid" style={{ "--cols": b.cols, "--rows": rows }} role="group" aria-label="Furos do brocário, vistos de frente">
        {shown.map((id) => {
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
              aria-label={`Furo ${id}, ${holePlace(id, b.cols, rows)}: ${bitText(bit?.d, bit?.l)}${state ? " · " + BIT_STATES[state] : ""}`}
              title={`Furo ${id} · ${holePlace(id, b.cols, rows)}: ${bit?.d ? BIT_TYPES[typeOf(bit.t)].label + " · " : ""}${bitText(bit?.d, bit?.l)}${state ? " · " + BIT_STATES[state] : ""}`}
            >
              {bit?.d ? sizeLabel(bit.d) : "—"}
            </button>
          );
        })}
      </div>
      <p className="log-brocario-front" aria-hidden="true">
        Frente da caixa (lado das etiquetas)
      </p>

      {hole && (
        <section className="log-brocario-detail" aria-label={`Furo ${hole}`}>
          <div className="log-brocario-detail-head">
            <div>
              <b>
                Furo {hole}
                {!cur && " · vazio"}
              </b>
              <span className="log-brocario-where">{holePlace(hole, b.cols, rows)}</span>
              {cur && (
                <>
                  <span>
                    {curType.label} · {curType.norm}
                  </span>
                  <span>{bitText(cur.d, cur.l)}</span>
                </>
              )}
            </div>
            <button type="button" className="log-brocario-x" onClick={() => setHole(null)} aria-label="Fechar furo" title="Fechar furo">
              <X size={14} />
            </button>
          </div>
          {cur && (
            <div className="log-brocario-states" role="radiogroup" aria-label="Situação da broca">
              {STATES.map(([key, label]) => (
                <button key={label} type="button" role="radio" aria-checked={curState === key} className={curState === key ? "on " + (key || "ok") : ""} onClick={() => bro.setBitState(hole, key)}>
                  {label}
                </button>
              ))}
            </div>
          )}
          {!viewOnly && (
            <form className="log-brocario-form" onSubmit={save}>
              <label>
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
              <div className="log-brocario-actions">
                <button type="submit" className="log-btn primary" disabled={!d}>
                  <Check size={15} /> Guardar
                </button>
                {cur && (
                  <button type="button" className="log-btn ghost" onClick={() => (bro.clearBit(hole), setHole(null), setD(""), setL(""))}>
                    Tirar broca
                  </button>
                )}
              </div>
            </form>
          )}
        </section>
      )}

      {viewOnly && b.on && <p className="log-brocario-note">Em cima do {b.on}</p>}

      {!viewOnly && (
        <details className="log-brocario-settings">
          <summary>Ajustes do brocário</summary>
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
          <div className="log-brocario-tools">
            {!b.on && (
              <>
                <button type="button" className="log-btn" onClick={() => bro.rotate(-15)} title="Girar 15° para a esquerda" aria-label="Girar para a esquerda">
                  <RotateCcw size={15} />
                </button>
                <button type="button" className="log-btn" onClick={() => bro.rotate(15)} title="Girar 15° para a direita" aria-label="Girar para a direita">
                  <RotateCw size={15} />
                </button>
              </>
            )}
            <button type="button" className="log-btn danger" onClick={bro.remove}>
              <Trash2 size={15} /> Remover
            </button>
          </div>
        </details>
      )}
    </aside>
  );
}
