// Fechamentos de turno no Supabase (tabela shift_closings). Quem e quando são carimbados pelo
// servidor; o app manda o hangar, o que estava fora e a observação.
const FACTORY = "main";
const RECENT = 10; // o histórico curto do painel FOD
const COLS = "id, building_id, building_name, closed_by, closed_by_name, closed_at, out_count, overdue_count, items, note";
const TIMEOUT_MS = 15000;
const deadline = () => AbortSignal.timeout(TIMEOUT_MS);
const MISSING = new Set(["PGRST205", "42P01"]); // tabela ainda não criada no projeto
let channelSeq = 0;

const fail = (error) => {
  throw Object.assign(new Error(error.message), { code: error.code });
};

export function createClosingApi(sb) {
  const table = () => sb.from("shift_closings");
  return {
    // os últimos do hangar; null = a tabela não existe (o botão some)
    async list(buildingId) {
      const { data, error } = await table().select(COLS).eq("factory_id", FACTORY).eq("building_id", buildingId).order("closed_at", { ascending: false }).limit(RECENT).abortSignal(deadline());
      if (MISSING.has(error?.code)) return null;
      if (error) fail(error);
      return data;
    },
    async close(fields) {
      const { data, error } = await table().insert({ ...fields, factory_id: FACTORY }).select(COLS).single().abortSignal(deadline());
      if (error?.code === "42501") return { denied: true };
      if (error?.code === "23514") return { invalid: true }; // passou de um limite da tabela
      if (error) fail(error);
      return { ok: true, row: data };
    },
    // onReady: canal (re)conectado; quem usa relê a lista (fechamentos feitos durante a queda)
    subscribe(onRow, onReady = () => {}) {
      const channel = sb
        .channel("fechamentos-" + ++channelSeq)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "shift_closings" }, (p) => p.new?.id && onRow(p.new))
        .subscribe((status) => status === "SUBSCRIBED" && onReady());
      return () => sb.removeChannel(channel);
    },
  };
}
