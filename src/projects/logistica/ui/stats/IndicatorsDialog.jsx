import { useEffect, useMemo, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ClipboardCheck, Clock, PackageOpen, Timer, Wrench, X } from "lucide-react";
import { hoursText, indicators } from "../../domain/stats/indicators.js";

const PERIODS = [
  [7, "7 dias"],
  [30, "30 dias"],
];
const n = (v, one, many) => `${v} ${v === 1 ? one : many}`;

// Indicadores da fábrica: ferramentas (FOD), reposição e fechamentos de turno no período, e por área.
// Lê a nuvem ao abrir e ao trocar o período. api = createStatsApi (app/stats/statsApi.js).
export default function IndicatorsDialog({ open, onClose, api }) {
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setError(null);
    setData(null); // nada de números de outro período enquanto lê
    api.load(days).then(
      (d) => alive && (setData({ ...d, days }), setNow(Date.now())),
      () => alive && setError("Não foi possível ler os dados (sem conexão?)."),
    );
    return () => (alive = false);
  }, [open, days, api]);
  const r = useMemo(() => data && indicators({ ...data, now, days: data.days }), [data, now]);
  const manyHangars = r && new Set(r.byArea.map((a) => a.building)).size > 1;
  const cards = r && [
    { icon: Wrench, label: "Ferramentas fora agora", value: r.tools.outNow, sub: r.tools.overdueNow ? `${r.tools.overdueNow} há mais de 12 h` : "nenhuma atrasada", tone: r.tools.overdueNow ? "red" : r.tools.outNow ? "amber" : "" },
    { icon: Clock, label: "Tempo médio fora", value: hoursText(r.tools.avgOutHours), sub: n(r.tools.taken, "retirada no período", "retiradas no período") },
    { icon: PackageOpen, label: "Reposição em aberto", value: r.replenish.openNow, sub: n(r.replenish.done, "atendida no período", "atendidas no período"), tone: r.replenish.openNow ? "amber" : "" },
    { icon: Timer, label: "Tempo até repor", value: hoursText(r.replenish.avgHours), sub: "do pedido à entrega" },
    {
      icon: ClipboardCheck,
      label: "Turnos fechados",
      value: r.closings.count,
      sub: r.closings.count ? `${r.closings.clean} com tudo no lugar` : "nenhum no período",
      tone: r.closings.count > r.closings.clean ? "amber" : "",
    },
  ];
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="log-dialog-backdrop" />
        <Dialog.Popup className="log-dialog log-acc-dialog is-wide log-stats">
          <header className="log-acc-head">
            <Dialog.Title className="log-dialog-title">Indicadores</Dialog.Title>
            <Dialog.Close className="log-icon-btn" aria-label="Fechar">
              <X size={16} />
            </Dialog.Close>
          </header>
          <div className="log-stats-period" role="group" aria-label="Período">
            {PERIODS.map(([d, label]) => (
              <button key={d} className={"log-btn ghost" + (days === d ? " on" : "")} aria-pressed={days === d} onClick={() => setDays(d)}>
                Últimos {label}
              </button>
            ))}
          </div>
          {error && <p className="log-entry-msg is-err">{error}</p>}
          {!r && !error && <p className="log-entry-note">Carregando…</p>}
          {r && (
            <div className="log-acc-scroll">
              <div className="log-kpis log-kpis-panel log-stats-cards">
                {cards.map(({ icon: Icon, label, value, sub, tone }) => (
                  <div className={"log-kpi" + (tone ? " tone-" + tone : "")} key={label}>
                    <span className="log-kpi-icon" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <div>
                      <small>{label}</small>
                      <b>{value}</b>
                      <small>{sub}</small>
                    </div>
                  </div>
                ))}
              </div>
              {data.truncated && <p className="log-entry-note">Muitos registros no período: as contas usam só os 1000 mais recentes de cada tipo.</p>}
              {r.closings.last && (
                <p className="log-entry-note">
                  Último fechamento: {r.closings.last.closed_by_name || "alguém"}, {r.closings.last.building_name || r.closings.last.building_id},{" "}
                  {new Date(r.closings.last.closed_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}.
                </p>
              )}
              <section className="log-acc-section" aria-label="Ferramentas por área">
                <h3>Ferramentas por área</h3>
                {r.byArea.length === 0 ? (
                  <p className="log-entry-note">Nenhuma retirada no período.</p>
                ) : (
                  <table className="log-stats-table">
                    <thead>
                      <tr>
                        <th scope="col">Área</th>
                        <th scope="col">Fora agora</th>
                        <th scope="col">Retiradas</th>
                        <th scope="col">Tempo médio</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.byArea.map((a) => (
                        <tr key={a.building + "|" + a.name} className={a.overdue ? "late" : a.outNow ? "out" : ""}>
                          <th scope="row">
                            {a.name}
                            {manyHangars && a.building && <small> · {a.building}</small>}
                          </th>
                          <td>
                            {a.outNow}
                            {a.overdue > 0 && <small> ({a.overdue} atrasada{a.overdue > 1 ? "s" : ""})</small>}
                          </td>
                          <td>{a.taken}</td>
                          <td>{hoursText(a.avgOutHours)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
