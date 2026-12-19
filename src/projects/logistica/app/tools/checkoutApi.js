// Retiradas de ferramentas no Supabase (tabela tool_checkouts). Quem e quando são carimbados pelo
// servidor; o app manda só a ferramenta e a área.
const FACTORY = "main";
const RECENT_DAYS = 30; // devolvidas recentes: o histórico do card
const RECENT_MAX = 500; // só as mais novas (o servidor corta em 1000 linhas por consulta)
const COLS = "id, building_id, cabinet_id, tool_id, tool_label, area_id, area_name, taken_by, taken_by_name, taken_at, returned_at, returned_by, returned_by_name, badge_owner_name";
const TIMEOUT_MS = 15000; // sem resposta nesse tempo: desiste (o botão não fica preso)
const deadline = () => AbortSignal.timeout(TIMEOUT_MS);
const MISSING = new Set(["PGRST205", "42P01"]); // tabela ainda não criada no projeto
let channelSeq = 0;

const fail = (error) => {
  throw Object.assign(new Error(error.message), { code: error.code });
};

export function createCheckoutApi(sb) {
  const table = () => sb.from("tool_checkouts");
  return {
    // Abertas (todas: são as que importam contra FOD) + devolvidas recentes, as mais novas primeiro.
    // null: a tabela ainda não existe (o controle fica desligado, sem aviso).
    async list() {
      const since = new Date(Date.now() - RECENT_DAYS * 86400000).toISOString();
      const [open, past] = await Promise.all([
        table().select(COLS).eq("factory_id", FACTORY).is("returned_at", null).abortSignal(deadline()),
        table().select(COLS).eq("factory_id", FACTORY).not("returned_at", "is", null).gte("returned_at", since).order("returned_at", { ascending: false }).limit(RECENT_MAX).abortSignal(deadline()),
      ]);
      if (MISSING.has(open.error?.code)) return null;
      if (open.error || past.error) fail(open.error || past.error);
      return [...open.data, ...past.data];
    },
    async take(fields) {
      const { data, error } = await table().insert({ ...fields, factory_id: FACTORY }).select(COLS).single().abortSignal(deadline());
      if (error?.code === "23505") return { exists: true }; // outra pessoa retirou antes
      if (error?.code === "42501") return { denied: true };
      if (error) fail(error);
      return { ok: true, row: data };
    },
    // só fecha a retirada ainda aberta; nada gravado = alguém devolveu antes (ou o RLS recusou)
    async giveBack(id) {
      const { data, error } = await table().update({ returned_at: new Date().toISOString() }).eq("id", id).is("returned_at", null).select(COLS).abortSignal(deadline());
      if (error?.code === "42501") return { denied: true };
      if (error) fail(error);
      return data.length ? { ok: true, row: data[0] } : { changed: true };
    },
    // onReady: canal (re)conectado; quem usa relê a lista (eventos perdidos com o celular dormindo)
    subscribe(onRow, onReady = () => {}) {
      const channel = sb
        .channel("retiradas-" + ++channelSeq)
        .on("postgres_changes", { event: "*", schema: "public", table: "tool_checkouts" }, (p) => p.new?.id && onRow(p.new))
        .subscribe((status) => status === "SUBSCRIBED" && onReady());
      return () => sb.removeChannel(channel);
    },
  };
}
