import { createClient } from "@supabase/supabase-js";
import { cloudConfig } from "./cloudConfig.js";

// Cliente do Supabase (um só no app) ou null sem configuração.
let client;
export function getClient() {
  if (client !== undefined) return client;
  const cfg = cloudConfig();
  client = cfg ? createClient(cfg.url, cfg.key, { auth: { persistSession: true, detectSessionInUrl: true } }) : null;
  return client;
}

const FACTORY = "main";
const BUILDING_COLS = "building_id, ord, rev, data, updated_by, session_id";
const toRow = (r) => ({ id: r.building_id, ord: r.ord, rev: r.rev, data: r.data, updated_by: r.updated_by, session_id: r.session_id });

// Erro de rede/servidor vira exceção (o núcleo de sincronização trata como "sem conexão").
const check = ({ data, error }) => {
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data;
};

// A API que o núcleo de sincronização (cloudSync) usa. Toda escrita grava session_id (para a
// própria aba ignorar o eco do Realtime); rev, updated_at e updated_by quem grava é o banco.
export function createSupabaseApi(sb, { sessionId }) {
  const buildings = () => sb.from("factory_buildings");
  const site = () => sb.from("factory_site");
  const fetchBuilding = async (id) =>
    check(await buildings().select(BUILDING_COLS).eq("factory_id", FACTORY).eq("building_id", id).maybeSingle());

  return {
    async fetchAll() {
      const s = check(await site().select("rev, data, updated_by, session_id").eq("id", FACTORY).maybeSingle());
      const rows = check(await buildings().select(BUILDING_COLS).eq("factory_id", FACTORY));
      return { site: s, rows: rows.map(toRow) };
    },
    async insertBuilding({ id, ord, data }) {
      const res = await buildings().insert({ factory_id: FACTORY, building_id: id, ord, data, session_id: sessionId }).select("rev").single();
      if (res.error?.code === "23505") return { taken: true };
      if (res.error?.code === "42501") return { denied: true }; // RLS: fora da lista de editores
      return { ok: true, rev: check(res).rev };
    },
    // expectRev: só grava se a nuvem ainda estiver nessa revisão (mudança feita sem rede).
    async updateBuilding({ id, ord, data }, { expectRev = null } = {}) {
      let q = buildings().update({ ord, data, session_id: sessionId }).eq("factory_id", FACTORY).eq("building_id", id);
      if (expectRev != null) q = q.eq("rev", expectRev);
      const rows = check(await q.select("rev"));
      if (rows.length) return { ok: true, rev: rows[0].rev };
      // nada gravado: apagado por outro, revisão mudou (sem rede) ou o RLS recusou (saiu da lista)
      const remote = await fetchBuilding(id);
      if (!remote) return { gone: true };
      return expectRev != null && remote.rev !== expectRev ? { conflict: true, remote: toRow(remote) } : { denied: true, remote: toRow(remote) };
    },
    async deleteBuilding(id) {
      check(await buildings().delete().eq("factory_id", FACTORY).eq("building_id", id));
      return { ok: true };
    },
    async saveSite(data, { expectRev = null } = {}) {
      if (expectRev == null) {
        const r = check(await site().upsert({ id: FACTORY, data, session_id: sessionId }).select("rev").single());
        return { ok: true, rev: r.rev };
      }
      const rows = check(await site().update({ data, session_id: sessionId }).eq("id", FACTORY).eq("rev", expectRev).select("rev"));
      if (rows.length) return { ok: true, rev: rows[0].rev };
      const remote = check(await site().select("rev, data, updated_by").eq("id", FACTORY).maybeSingle());
      // nenhuma linha gravada mas a revisão é a mesma: a nuvem recusou (conta sem permissão)
      return remote && remote.rev === expectRev ? { denied: true, remote } : { conflict: true, remote };
    },
    // onChange({ table: "site"|"building", type: "upsert"|"delete", id, ord, rev, data, updated_by, session_id })
    subscribe(onChange, onState = () => {}) {
      const emitBuilding = async (p) => {
        if (p.eventType === "DELETE") return onChange({ table: "building", type: "delete", id: p.old.building_id, updated_by: null });
        let r = p.new;
        // registro grande demais para o Realtime: chega sem o conteúdo; busca a linha
        if (r.data === undefined) r = (await fetchBuilding(r.building_id)) ?? r;
        onChange({ table: "building", type: "upsert", ...toRow(r) });
      };
      const emitSite = async (p) => {
        let r = p.new;
        if (r?.data === undefined) r = check(await site().select("rev, data, updated_by, session_id").eq("id", FACTORY).maybeSingle());
        if (r) onChange({ table: "site", type: "upsert", id: "@site", rev: r.rev, data: r.data, updated_by: r.updated_by, session_id: r.session_id });
      };
      const channel = sb
        .channel("fabrica-main")
        // sem filtro: exclusões só passam por filtro com replica identity full (há uma fábrica só)
        .on("postgres_changes", { event: "*", schema: "public", table: "factory_buildings" }, (p) => emitBuilding(p).catch(() => {}))
        .on("postgres_changes", { event: "*", schema: "public", table: "factory_site" }, (p) => emitSite(p).catch(() => {}))
        .subscribe((status) => onState(status));
      return () => sb.removeChannel(channel);
    },
  };
}
