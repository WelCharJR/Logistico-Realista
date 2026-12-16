import { merge3 } from "../../domain/factory/merge3.js";
import { moveClashingFills } from "../../domain/factory/slotClash.js";

// Outra pessoa gravou antes (conflito de revisão): junta a mudança local com a da nuvem, a partir da
// versão de que as duas partiram (base), e grava o juntado — de novo, se gravarem outra vez no
// meio. now: o que a tela tem agora (a pessoa pode ter seguido editando durante o envio).
// Devolve { res, merged, screen, info, remote } ou null (sem base: não dá para juntar), ou
// { gaveUp: true } se gravaram de novo a cada tentativa (o pendente fica e tenta depois).
// res sem ok: o prédio sumiu ou a gravação foi recusada no meio (quem chama trata).
export async function saveMerged({ base, local, remote, offline, save, now = () => local }) {
  if (base === undefined || !remote?.data) return null;
  for (let tries = 0; tries < 3; tries++) {
    // no mesmo campo vale a mais nova: a local, se feita com rede; a da nuvem, se feita sem
    // os dois encheram a mesma caixa livre: o material local muda de caixa em vez de sumir um dos dois
    const mine = moveClashingFills(base, local, remote.data);
    const { merged, conflicts } = merge3(base, mine, remote.data, { prefer: offline ? "remote" : "local" });
    const res = await save(merged, remote.rev, remote);
    if (res.conflict && res.remote) {
      remote = res.remote;
      continue;
    }
    if (!res.ok) return { res };
    const cur = now();
    if (cur === undefined) return { res, gone: true }; // apagado aqui durante o envio: o apagar sobe em seguida
    const screen = cur === local ? merged : merge3(local, cur, merged).merged;
    return { res, merged, screen, remote, info: { conflicts, lost: !!offline && conflicts.length > 0, by: remote.updated_by ?? null } };
  }
  return { gaveUp: true };
}

// Posição do prédio na lista (ord): vale a de quem mudou; se os dois mudaram, a local (clash: avisar).
export function placeOf(baseOrd, localOrd, remoteOrd) {
  if (baseOrd == null || remoteOrd == null || remoteOrd === baseOrd || remoteOrd === localOrd) return { ord: localOrd, clash: false };
  return localOrd === baseOrd ? { ord: remoteOrd, clash: false } : { ord: localOrd, clash: true };
}
