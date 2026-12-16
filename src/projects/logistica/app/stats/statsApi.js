// Dados dos indicadores: as linhas do período (retiradas, reposição e fechamentos de turno), lidas
// na hora em que a tela abre. As contas ficam em domain/stats/indicators.js.
const FACTORY = "main";
const MAX = 2000;
const TIMEOUT_MS = 15000;
const MISSING = new Set(["PGRST205", "42P01"]);
const deadline = () => AbortSignal.timeout(TIMEOUT_MS);

const rows = ({ data, error }, optional = false) => {
  if (optional && MISSING.has(error?.code)) return [];
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data || [];
};

export function createStatsApi(sb) {
  return {
    async load(days) {
      const since = new Date(Date.now() - days * 86400000).toISOString();
      const [checkouts, replenish, closings] = await Promise.all([
        sb.from("tool_checkouts").select("taken_at, returned_at, area_name, building_id").eq("factory_id", FACTORY).or(`returned_at.is.null,taken_at.gte.${since},returned_at.gte.${since}`).limit(MAX).abortSignal(deadline()),
        sb.from("replenish_requests").select("status, created_at, updated_at, delivered_at, building_id").eq("factory_id", FACTORY).or(`status.in.(aberto,recolhido,pronto),updated_at.gte.${since}`).limit(MAX).abortSignal(deadline()),
        sb.from("shift_closings").select("closed_at, closed_by_name, out_count, building_id, building_name").eq("factory_id", FACTORY).gte("closed_at", since).order("closed_at", { ascending: false }).limit(MAX).abortSignal(deadline()),
      ]);
      return { checkouts: rows(checkouts), replenish: rows(replenish), closings: rows(closings, true) };
    },
  };
}
