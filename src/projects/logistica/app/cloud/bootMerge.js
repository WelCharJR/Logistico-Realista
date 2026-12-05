import { joinFactory, splitFactory } from "../../domain/factory/cloudDiff.js";
import { SITE_ID } from "./cloudSync.js";

// Fábrica ao abrir o app: a da nuvem, menos o que ficou pendente aqui (mudanças que ainda não
// subiram): prédio mudado fica com a versão local, criado sem rede continua, apagado sem rede
// continua apagado; o pátio pendente também fica o local. pendingOf(id) -> { delete } | null.
export function mergeBoot(local, cloud, pendingOf) {
  const mine = splitFactory(local);
  const rows = [];
  for (const r of cloud.rows) {
    const p = pendingOf(r.id);
    if (!p) rows.push(r);
    else if (!p.delete) {
      const own = mine.buildings.find((b) => b.id === r.id);
      rows.push(own ? { ...r, data: own.data } : r);
    }
  }
  for (const b of mine.buildings) if (!cloud.rows.some((r) => r.id === b.id) && pendingOf(b.id) && !pendingOf(b.id).delete) rows.push(b);
  const siteData = cloud.site && !pendingOf(SITE_ID) ? cloud.site.data : mine.site;
  return joinFactory(siteData, rows);
}
