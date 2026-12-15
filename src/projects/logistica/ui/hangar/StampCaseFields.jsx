import { useEffect, useState } from "react";
import { ALL_SETS, STAMP_STATES, caseOf, clearStamp, setStamp, setStampState, stampText, stampsOf } from "../../domain/tools/rivetSets.js";

const STATES = [[null, "Ok"], ...Object.entries(STAMP_STATES)];
// "Universal 1/8"" → ["U", "1/8""]; "Plano 1"" → ["Plano", "1""] (duas linhas no quadradinho estreito)
const short = (k) => {
  const [kind, size] = ALL_SETS[k].label.split(" ");
  return [kind === "Universal" ? "U" : kind, size];
};

// Estampos da caixa, estampo por estampo (como os furos do brocário): as posições numa fileira só
// (7 na caixa do martelete, 8 na dos sets do squeezer),
// como na espuma da caixa aberta vista de frente (a 1 é a da esquerda); escolher uma posição mostra
// em que rebite o estampo encaixa, deixa trocar o estampo, marcar faltando/quebrado ou tirar, e
// onSlot avisa a cena, que marca a posição na caixa. onChange recebe a lista nova.
export default function StampCaseFields({ tool, viewOnly, onChange, onSlot }) {
  const [slot, setSlot] = useState(null);
  useEffect(() => onSlot?.(slot), [slot]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onSlot?.(null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const stamps = stampsOf(tool);
  const { sets, title } = caseOf(tool);
  const current = slot && stamps.find((x) => x.id === slot);
  const filled = stamps.filter((x) => x.k).length;
  const problems = stamps.filter((x) => x.k && x.s).length;
  return (
    <div className="log-stamp-case">
      <span className="log-eyebrow">{title}</span>
      <div className={"log-brocario-grid log-stamp-grid" + (stamps.length > 7 ? " many" : "")} style={{ "--cols": stamps.length, "--rows": 1 }} role="group" aria-label={title + " da caixa, vistos de frente"}>
        {stamps.map((x) => (
          <button
            key={x.id}
            type="button"
            className={"log-brocario-hole" + (x.k ? " full" : "") + (x.s ? " " + (x.s === "quebrado" ? "quebrada" : x.s) : "") + (slot === x.id ? " on" : "")}
            onClick={() => setSlot(slot === x.id ? null : x.id)}
            aria-pressed={slot === x.id}
            aria-label={`Posição ${x.id}, ${x.id}ª da esquerda: ${stampText(x)}${x.s ? " · " + STAMP_STATES[x.s] : ""}`}
            title={`Posição ${x.id}: ${stampText(x)}${x.s ? " · " + STAMP_STATES[x.s] : ""}`}
          >
            {x.k ? (
              <>
                <b>{short(x.k)[0]}</b>
                <small>{short(x.k)[1]}</small>
              </>
            ) : (
              "—"
            )}
          </button>
        ))}
      </div>
      <p className="log-brocario-front" aria-hidden="true">
        Frente da caixa
      </p>
      {current && (
        <div className="log-brocario-form">
          <b>
            Posição {current.id}
            {current.k ? " · " + sets[current.k].label : " · vazia"}
          </b>
          <span className="log-brocario-where">{current.id}ª da esquerda</span>
          {current.k && <small>Encaixa no rebite {sets[current.k].fits}</small>}
          {!viewOnly && (
            <>
              <label className="log-brocario-type">
                Estampo
                <select value={current.k || ""} onChange={(e) => onChange(e.target.value ? setStamp(tool, current.id, e.target.value) : clearStamp(tool, current.id))}>
                  <option value="">Vazio (sem estampo)</option>
                  {Object.entries(sets).map(([k, set]) => (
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
