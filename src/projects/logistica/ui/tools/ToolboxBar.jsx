import { useLayoutEffect, useRef } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { BADGES } from "../../domain/tools/badges.js";
import { toolLabel } from "../../domain/tools/toolbox.js";
import { areaTitle } from "../../domain/hangar/areaMembers.js";

const STATE_TEXT = { separada: "separada", comigo: "com você", marcada: "marcada para devolver", devolvendo: "registrando devolução" };

// Barra da caixa de ferramentas, colada embaixo da tela (a caixa 3D fica logo acima dela).
// onPlace({ barPx, barArea }): da borda de baixo da tela até o topo da barra, e o trecho { x: centro, w }
// que ela ocupa, para a cena deixar a caixa acima dela.
export default function ToolboxBar({ toolbox, onPlace, mobile = false }) {
  const ref = useRef(null);
  const report = useRef(onPlace);
  report.current = onPlace;
  const hidden = toolbox.view === "fechada";
  useLayoutEffect(() => {
    const el = ref.current;
    if (hidden || !el) return;
    const send = () => report.current({ barPx: Math.round(el.offsetParent.clientHeight - el.offsetTop), barArea: { x: el.offsetLeft + el.offsetWidth / 2, w: el.offsetWidth } });
    send();
    const ro = new ResizeObserver(send);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hidden]);
  if (hidden) return null;

  const { summary, mode, busy, items, areas, trays } = toolbox;
  const strip = mobile && toolbox.view === "faixa";
  const giving = mode === "devolver";
  const perDrawer = Array.from({ length: trays }, (_, i) => [...toolbox.spots.values()].filter((s) => s.tray === i).length);
  const primary = (
    <button className="log-btn primary log-toolbox-go" disabled={busy || !summary.primary.enabled} onClick={giving ? toolbox.giveBack : toolbox.take}>
      {summary.primary.label}
    </button>
  );
  const close = (
    <button className="log-close log-toolbox-x" onClick={toolbox.close} aria-label="Fechar a caixa">
      <X size={16} />
    </button>
  );
  const info = (
    <div className={"log-toolbox-info " + summary.tone} aria-live="polite">
      <b>{summary.text}</b>
      {summary.badges && (
        <span className={"log-toolbox-badges" + (toolbox.badges.over ? " over" : "")}>
          {strip ? <span aria-hidden="true">{`${toolbox.badges.used}/${BADGES}`}</span> : summary.badges}
          {strip && <span className="log-sr">{summary.badges}</span>}
        </span>
      )}
      {summary.hint && <span className="log-toolbox-hint">{summary.hint}</span>}
      {summary.reason && <span className="log-toolbox-reason">{summary.reason}</span>}
      {summary.status && <span className="log-toolbox-reason">{summary.status}</span>}
    </div>
  );

  return (
    <section ref={ref} className={"log-toolbox-bar" + (mobile ? " mobile" : "") + (strip ? " strip" : "")} aria-label="Caixa de ferramentas">
      <ul className="log-toolbox-list" aria-label="Gavetas e ferramentas da caixa">
        {perDrawer.map((n, i) => (
          <li key={"gaveta-" + i}>
            <button onClick={() => toolbox.setTray(i)} aria-current={i === toolbox.tray ? "true" : undefined}>
              Gaveta {i + 1} <em>{n} {n === 1 ? "ferramenta" : "ferramentas"}</em>
            </button>
          </li>
        ))}
        {items.map((item) => (
          <li key={item.key}>
            <button disabled={busy} aria-pressed={item.state === "marcada"} onClick={() => toolbox.tapInBox(item.key)}>
              {toolLabel(item.tool)} <em>{STATE_TEXT[item.state]}</em>
            </button>
          </li>
        ))}
      </ul>
      {strip ? (
        <div className="log-toolbox-row">
          {info}
          <button className="log-close log-toolbox-x" onClick={() => toolbox.open("aberta")} aria-label="Ver a caixa">
            <ChevronUp size={18} />
          </button>
          {primary}
          {close}
        </div>
      ) : (
        <>
          <div className="log-toolbox-row">
            {info}
            {!mobile && <Controls toolbox={toolbox} areas={areas} />}
            {mobile && (
              <button className="log-close log-toolbox-x" onClick={() => toolbox.open("faixa")} aria-label="Recolher a caixa">
                <ChevronDown size={18} />
              </button>
            )}
            {!mobile && <Actions toolbox={toolbox} giving={giving} primary={primary} />}
            {close}
          </div>
          {mobile && (
            <div className="log-toolbox-row">
              <Controls toolbox={toolbox} areas={areas} />
              <Actions toolbox={toolbox} giving={giving} primary={primary} />
            </div>
          )}
        </>
      )}
    </section>
  );
}

// "Vai usar em" e "Quem está pegando?": só no modo pegar
function Controls({ toolbox, areas }) {
  if (toolbox.mode !== "pegar") return null;
  return (
    <>
      {areas.length > 0 && toolbox.summary.drafts > 0 && (
        <label className="log-toolbox-field">
          <span>Vai usar em</span>
          <select value={toolbox.areaId} onChange={(e) => toolbox.setAreaId(e.target.value)} disabled={toolbox.busy} aria-label="Vai usar em">
            <option value="">Sem área</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>{areaTitle(a)}</option>
            ))}
          </select>
        </label>
      )}
      {toolbox.asksName && (
        <input className="log-toolbox-name" value={toolbox.who} onChange={(e) => toolbox.setWho(e.target.value)} placeholder="Quem está pegando?" aria-label="Quem está pegando?" disabled={toolbox.busy} />
      )}
    </>
  );
}

function Actions({ toolbox, giving, primary }) {
  const { drafts, mine } = toolbox.summary;
  return (
    <div className="log-toolbox-actions">
      {giving && <button className="log-btn ghost" onClick={() => toolbox.setMode("pegar")}>Voltar a pegar</button>}
      {!giving && mine > 0 && <button className="log-btn ghost" onClick={() => toolbox.setMode("devolver")}>Devolver</button>}
      {!giving && drafts > 0 && <button className="log-btn ghost" onClick={toolbox.empty} disabled={toolbox.busy}>Esvaziar</button>}
      {primary}
    </div>
  );
}
