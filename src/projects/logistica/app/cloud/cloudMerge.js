import { merge3 } from "../../domain/factory/merge3.js";

// Outra pessoa gravou antes (conflito de revisão): junta a mudança local com a da nuvem, a partir da
// versão de que as duas partiram (base), e grava o juntado — de novo, se gravarem outra vez no
// meio. now: o que a tela tem agora (a pessoa pode ter seguido editando durante o envio).
// Devolve { res, merged, screen, info } ou null (sem base: não dá para juntar; ou desistiu).
// res sem ok: o prédio sumiu ou a gravação foi recusada no meio (quem chama trata).
export async function saveMerged({ base, local, remote, offline, save, now = () => local }) {
  if (base === undefined || !remote?.data) return null;
  for (let tries = 0; tries < 3; tries++) {
    // no mesmo campo vale a mais nova: a local, se feita com rede; a da nuvem, se feita sem
    const { merged, conflicts } = merge3(base, local, remote.data, { prefer: offline ? "remote" : "local" });
    const res = await save(merged, remote.rev);
    if (res.conflict && res.remote) {
      remote = res.remote;
      continue;
    }
    if (!res.ok) return { res };
    const cur = now();
    const screen = cur === undefined || cur === local ? merged : merge3(local, cur, merged).merged;
    return { res, merged, screen, info: { conflicts, lost: !!offline && conflicts.length > 0, by: remote.updated_by ?? null } };
  }
  return null;
}
