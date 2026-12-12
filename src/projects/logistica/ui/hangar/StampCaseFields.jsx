import { useState } from "react";
import { RIVET_SETS, STAMP_STATES, clearStamp, setStamp, setStampState, stampText, stampsOf } from "../../domain/tools/rivetSets.js";

const STATES = [[null, "Ok"], ...Object.entries(STAMP_STATES)];
const short = (k) => RIVET_SETS[k].label.replace("Universal ", "U ");

// Estampos da caixa, estampo por estampo (como os furos do brocário): as posições na ordem da
// espuma, da esquerda para a direita; escolher uma posição mostra em que rebite o estampo encaixa,
// deixa trocar o estampo, marcar faltando/quebrado ou tirar. onChange recebe a lista nova.
export default function StampCaseFields({ tool, viewOnly, onChange }) {
  const [slot, setSlot] = useState(null);
  const stamps = stampsOf(tool);
  const current = slot && stamps.find((x) => x.id === slot);
  const filled = stamps.filter((x) => x.k).length;
  const problems = stamps.filter((x) => x.k && x.s).length;
  return (
    <div className="log-stamp-case">
      <span className="log-eyebrow">Estampos</span>
      <div className="log-brocario-grid" style={{ "--cols": 4 }} aria-label="Estampos da caixa">
        {stamps.map((x) => (
          <button
            key={x.id}
            type="button"
            className={"log-brocario-hole" + (x.k ? " full" : "") + (x.s ? " " + (x.s === "quebrado" ? "quebrada" : x.s) : "") + (slot === x.id ? " on" : "")}
            onClick={() => setSlot(slot === x.id ? null : x.id)}
            aria-pressed={slot === x.id}
            aria-label={`Posição ${x.id}: ${stampText(x)}${x.s ? " · " + STAMP_STATES[x.s] : ""}`}
            title={`Posição ${x.id}: ${stampText(x)}${x.s ? " · " + STAMP_STATES[x.s] : ""}`}
          >
            <i aria-hidden="true" />
            <b>{x.k ? short(x.k) : "—"}</b>
            <small>{x.s ? STAMP_STATES[x.s] : x.k ? "ok" : "vazio"}</small>
          </button>
        ))}
      </div>
      {current && (
        <div className="log-brocario-form">
          <b>Posição {current.id}</b>
          <small>{current.k ? "Encaixa no rebite " + RIVET_SETS[current.k].fits : "Posição vazia"}</small>
          {!viewOnly && (
            <>
              <label className="log-brocario-type">
                Estampo
                <select value={current.k || ""} onChange={(e) => onChange(e.target.value ? setStamp(tool, current.id, e.target.value) : clearStamp(tool, current.id))}>
                  <option value="">Vazio (sem estampo)</option>
                  {Object.entries(RIVET_SETS).map(([k, set]) => (
                    <option key={k} value={k}>
                      {set.label} · {set.fits}
                    </option>
                  ))}
                </select>
              </label>
              {current.k && (
                <div className="log-brocario-states" role="radiogroup" aria-label="Situação do estampo">
                  {STATES.map(([key, label]) => (
                    <button key={label} type="button" role="radio" aria-checked={current.s === key} className={current.s === key ? "on " + (key === "quebrado" ? "quebrada" : key || "ok") : ""} onClick={() => onChange(setStampState(tool, current.id, key))}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
      <small>
        {filled} de {stamps.length} com estampo{problems ? ` · ${problems} com problema` : ""}
      </small>
    </div>
  );
}
