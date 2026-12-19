import { ShieldCheck, X } from "lucide-react";
import { useCheckouts } from "./checkoutContext.js";
import { useBusy } from "./useBusy.js";
import ShiftClose from "./ShiftClose.jsx";
import { badgeText } from "../../domain/tools/badges.js";
import { AREA_TYPES } from "../../domain/hangar/stationLayout.js";
import { canGiveBack, durationText, fodByArea, fodSummary } from "../../domain/tools/checkouts.js";

// Conferência FOD do hangar aberto: cada área (vazias também) com as ferramentas fora, quem está com
// elas e há quanto tempo. Área sem nada fora = "Tudo de volta".
// onPick({ cabinet, drawer, tool }): fecha o painel e leva até a ferramenta (a gaveta abre).
const badgeNote = (c) => (badgeText(c) ? ` (${badgeText(c)})` : "");
const drawerOf = (cabinet, toolId) => cabinet.drawers.find((d) => d.tools.some((t) => t.id === toolId));
export default function FodPanel({ layout, onPick }) {
  const co = useCheckouts();
  const [busy, run] = useBusy();
  if (!co?.panelOpen) return null;
  const groups = fodByArea(layout, co.activeId, co.open(co.activeId, layout), co.now);
  const { out, overdue } = fodSummary(groups);
  return (
    <aside className="log-card log-fod-panel" aria-label="Conferência FOD">
      <header>
        <div>
          <span className="log-eyebrow">Conferência FOD · {co.hangarName || co.activeId}</span>
          <h3>{out ? `${out} ${out === 1 ? "ferramenta fora" : "ferramentas fora"}` : "Tudo no lugar"}</h3>
          {overdue > 0 && <small className="log-fod-late">{overdue} há mais de 12 h</small>}
        </div>
        <button className="log-close" onClick={co.closePanel} aria-label="Fechar a Conferência FOD">
          <X size={16} />
        </button>
      </header>
      {co.mode === "local" && <p className="log-hall-note">Retiradas registradas com "Quem pegou?" no modo editar.</p>}
      {co.mode === "wait" && <p className="log-hall-note log-fod-late">{co.status === "error" ? "Sem conexão: a lista pode estar incompleta." : "Carregando as retiradas…"}</p>}
      <div className="log-fod-groups">
        {groups.map((g) => (
          <section key={g.areaId ?? "sem-area"} className={"log-fod-group" + (g.items.length ? " open" : "")}>
            <h4>
              <i aria-hidden="true" style={{ background: (AREA_TYPES[g.type] || AREA_TYPES.generic).color }} />
              <span>
                {g.name}
                {g.removedArea && " (área removida)"}
              </span>
              {g.items.length ? (
                <b className={g.overdue ? "late" : "out"}>{g.items.length} fora{g.overdue ? ` · ${g.overdue} atrasada${g.overdue > 1 ? "s" : ""}` : ""}</b>
              ) : (
                <b className="ok">
                  <ShieldCheck size={13} aria-hidden="true" /> Tudo de volta
                </b>
              )}
            </h4>
            {g.items.length > 0 && (
              <ul>
                {g.items.map((it) => (
                  <li key={it.checkout.id} className={it.overdue ? "late" : ""}>
                    {it.removed ? (
                      <div className="log-fod-item">
                        <b>{it.checkout.toolLabel}</b>
                        <span>Ferramenta removida · com {it.checkout.takenByName || "alguém"}{badgeNote(it.checkout)}</span>
                        {canGiveBack(it.checkout, co) && (
                          <button className="log-btn" disabled={busy} onClick={() => run(() => co.giveBack(it.checkout))}>
                            Encerrar registro
                          </button>
                        )}
                      </div>
                    ) : (
                      <button className="log-fod-item" onClick={() => (co.closePanel(), onPick({ cabinet: it.cabinet, drawer: drawerOf(it.cabinet, it.tool.id), tool: it.tool }))}>
                        <b>{it.checkout.toolLabel}</b>
                        <span>
                          {it.checkout.takenByName || "Alguém"}{badgeNote(it.checkout)} · há {durationText(it.hours)} · {it.cabinet.id}
                          {it.checkout.legacy ? " · registro antigo" : ""}
                        </span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
        {groups.length === 0 && <small className="log-empty">Nenhuma área neste hangar e nenhuma ferramenta fora.</small>}
      </div>
      <ShiftClose groups={groups} />
    </aside>
  );
}
