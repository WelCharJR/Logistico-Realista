// Fila de reposição no Supabase (tabela replenish_requests): a mesma forma da loja local.
const FACTORY = "main";
const RECENT_DAYS = 40; // fechados recentes: os recorrentes atendidos do período atual
const COLS = "id, building_id, target_kind, target_id, box_id, source, period, status, label, requested_by, requester, created_at, updated_by, updated_at, round_at, delivered_at";

const fail = (error) => {
  throw Object.assign(new Error(error.message), { code: error.code });
};

export function createReplenishApi(sb) {
  const table = () => sb.from("replenish_requests");
  return {
    async list() {
      const since = new Date(Date.now() - RECENT_DAYS * 86400000).toISOString();
      const { data, error } = await table().select(COLS).eq("factory_id", FACTORY).or(`status.in.(aberto,recolhido,pronto),updated_at.gte.${since}`).order("created_at").limit(2000);
      if (error) fail(error);
      return data;
    },
    async insert(fields) {
      const { data, error } = await table().insert({ ...fields, factory_id: FACTORY }).select(COLS).single();
      if (error?.code === "23505") return { exists: true }; // outro editor registrou o mesmo recorrente
      if (error?.code === "42501") return { denied: true };
      if (error) fail(error);
      return { ok: true, row: data };
    },
    // from: só muda se o status ainda for esse; nada gravado = outro mudou antes (ou o RLS recusou)
    async update(id, patch, { from = null } = {}) {
      let q = table().update(patch).eq("id", id);
      if (from) q = q.eq("status", from);
      const { data, error } = await q.select(COLS);
      if (error?.code === "42501") return { denied: true };
      if (error) fail(error);
      if (data.length) return { ok: true, row: data[0] };
      return from ? { changed: true } : { denied: true };
    },
    // onReady: canal (re)conectado; quem usa relê a lista (eventos perdidos com o celular dormindo)
    subscribe(onRow, onReady = () => {}) {
      const channel = sb
        .channel("reposicao-main")
        .on("postgres_changes", { event: "*", schema: "public", table: "replenish_requests" }, (p) => p.new?.id && onRow(p.new))
        .subscribe((status) => status === "SUBSCRIBED" && onReady());
      return () => sb.removeChannel(channel);
    },
  };
}
