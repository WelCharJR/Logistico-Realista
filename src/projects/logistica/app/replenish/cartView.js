// O que a cena mostra do carrinho neste hangar: a volta pedida no painel ("Ver rota" / "Ver a volta")
// ou, sem pedido, a volta que está acontecendo agora. null = nada.
export function cartState(rep, buildingId, nowMs) {
  const entry = rep?.available ? rep.cartOf(buildingId) : null;
  if (!entry) return null;
  const view = rep.cartView;
  const round = view ? entry.rounds.find((r) => r.endAt > nowMs) : entry.rounds.find((r) => r.departAt <= nowMs && nowMs < r.endAt);
  if (!round) return null;
  const mode = view ? view.mode : "live";
  const key = [mode, view?.at || "", round.departAt.getTime(), round.items.map((i) => i.key).join(",")].join("|");
  return { key, plan: entry.planOf(round), departAt: round.departAt.getTime(), mode, startedAt: view?.at || 0 };
}
