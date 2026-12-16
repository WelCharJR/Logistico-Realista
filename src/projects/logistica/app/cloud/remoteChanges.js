// O que mudou na nuvem entre duas leituras (para avisar como se tivesse chegado pelo tempo real):
// prédios alterados ou apagados e o pátio. Ignora o que tem envio local esperando e o próprio eco.
// before: ids conhecidos antes; revsBefore: revisões antes; SITE_ID: a chave do pátio.
export function remoteChanges(res, { before, revsBefore, isPending, sessionId, SITE_ID }) {
  const out = [];
  for (const r of res.rows) {
    if (isPending(r.id) || revsBefore.get(r.id) === r.rev || r.session_id === sessionId) continue;
    out.push({ table: "building", type: "upsert", ...r });
  }
  for (const id of before) if (!res.rows.some((r) => r.id === id) && !isPending(id)) out.push({ table: "building", type: "delete", id, updated_by: null });
  if (res.site && !isPending(SITE_ID) && revsBefore.get(SITE_ID) !== res.site.rev && res.site.session_id !== sessionId) {
    out.push({ table: "site", type: "upsert", id: SITE_ID, ...res.site });
  }
  return out;
}
