// Dados dos indicadores: as linhas do período (retiradas, reposição e fechamentos de turno), lidas
// na hora em que a tela abre. As contas ficam em domain/stats/indicators.js.
// O servidor devolve no máximo MAX linhas por consulta: as retiradas abertas vêm à parte (sempre
// todas, contam "fora agora") e o período vem do mais novo ao mais velho; bateu no limite = truncated.
const FACTORY = "main";
const MAX = 1000;
const TIMEOUT_MS = 15000;
const MISSING = new Set(["PGRST205", "42P01"]);
const deadline = () => AbortSignal.timeout(TIMEOUT_MS);

const rows = ({ data, error }, optional = false) => {
  if (optional && MISSING.has(error?.code)) return [];
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data || [];
};
const CO = "taken_at, returned_at, area_name, building_id";

export function createStatsApi(sb) {
  return {
    async load(days) {
      const since = new Date(Date.now() - days * 86400000).toISOString();
      const [open, past, replenish, closings] = await Promise.all([
        sb.from("tool_checkouts").select(CO).eq("factory_id", FACTORY).is("returned_at", null).limit(MAX).abortSignal(deadline()),
        sb.from("tool_checkouts").select(CO).eq("factory_id", FACTORY).not("returned_at", "is", null).or(`taken_at.gte.${since},returned_at.gte.${since}`).order("returned_at", { ascending: false }).limit(MAX).abortSignal(deadline()),
        sb.from("replenish_requests").select("status, source, created_at, updated_at, delivered_at, building_id").eq("factory_id", FACTORY).or(`status.in.(aberto,recolhido,pronto),updated_at.gte.${since}`).order("updated_at", { ascending: false }).limit(MAX).abortSignal(deadline()),
        sb.from("shift_closings").select("closed_at, closed_by_name, out_count, building_id, building_name").eq("factory_id", FACTORY).gte("closed_at", since).order("closed_at", { ascending: false }).limit(MAX).abortSignal(deadline()),
      ]);
      const lists = { open: rows(open), past: rows(past), replenish: rows(replenish), closings: rows(closings, true) };
      return {
        checkouts: [...lists.open, ...lists.past],
        replenish: lists.replenish,
        closings: lists.closings,
        truncated: Object.values(lists).some((l) => l.length >= MAX),
      };
    },
  };
}
