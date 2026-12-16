// Indicadores do período (últimos `days` dias) a partir das linhas da nuvem: retiradas de ferramentas
// (tool_checkouts), fila de reposição (replenish_requests) e fechamentos de turno (shift_closings).
// Médias sem nenhum dado = null (a tela mostra "—"). Sem React, para testar no Node.
import { OVERDUE_HOURS } from "../tools/checkouts.js";

const HOUR = 3600e3;
const OPEN = new Set(["aberto", "recolhido", "pronto"]);
const t = (iso) => (iso ? Date.parse(iso) : NaN);
const avg = (list) => (list.length ? list.reduce((s, v) => s + v, 0) / list.length : null);
const NO_AREA = "Sem área";

export function indicators({ checkouts = [], replenish = [], closings = [], now = Date.now(), days = 7 }) {
  const since = now - days * 24 * HOUR;
  const open = checkouts.filter((c) => !c.returned_at);
  const isOverdue = (c) => (now - t(c.taken_at)) / HOUR >= OVERDUE_HOURS;
  const returned = checkouts.filter((c) => c.returned_at && t(c.returned_at) >= since);
  const outHours = (c) => (t(c.returned_at) - t(c.taken_at)) / HOUR;

  const areas = new Map();
  const areaOf = (c) => {
    const name = c.area_name || NO_AREA;
    if (!areas.has(name)) areas.set(name, { name, outNow: 0, overdue: 0, taken: 0, hours: [] });
    return areas.get(name);
  };
  for (const c of open) {
    const a = areaOf(c);
    a.outNow++;
    if (isOverdue(c)) a.overdue++;
  }
  for (const c of checkouts) if (t(c.taken_at) >= since) areaOf(c).taken++;
  for (const c of returned) areaOf(c).hours.push(outHours(c));

  const done = replenish.filter((r) => r.status === "atendido" && t(r.delivered_at || r.updated_at) >= since);
  const inPeriod = closings.filter((c) => t(c.closed_at) >= since).sort((a, b) => t(b.closed_at) - t(a.closed_at));
  return {
    tools: {
      outNow: open.length,
      overdueNow: open.filter(isOverdue).length,
      taken: checkouts.filter((c) => t(c.taken_at) >= since).length,
      avgOutHours: avg(returned.map(outHours)),
    },
    replenish: {
      openNow: replenish.filter((r) => OPEN.has(r.status)).length,
      done: done.length,
      avgHours: avg(done.map((r) => (t(r.delivered_at || r.updated_at) - t(r.created_at)) / HOUR)),
    },
    closings: { count: inPeriod.length, clean: inPeriod.filter((c) => !c.out_count).length, last: inPeriod[0] || null },
    byArea: [...areas.values()]
      .map(({ hours, ...a }) => ({ ...a, avgOutHours: avg(hours) }))
      .sort((a, b) => b.outNow - a.outNow || b.taken - a.taken || a.name.localeCompare(b.name, "pt-BR")),
  };
}

export const hoursText = (h) => (h == null ? "—" : h < 1 ? "menos de 1 h" : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} dias`);
