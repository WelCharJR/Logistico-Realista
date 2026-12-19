// Chapinhas de identificação: cada pessoa tem 15, e cada ferramenta que ela pega ocupa uma. Quando
// faltam, usa-se a de outra pessoa: a ferramenta segue no nome de quem pegou, com o dono da chapinha
// junto. checkout.badgeOwner: null = própria; "" = emprestada, sem nome; texto = de quem é.
// Sem React, para testar no Node.
export const BADGES = 15;

// mine: retiradas abertas da pessoa (de todos os hangares); drafts: quantas estão separadas.
// over: separadas que não cabem nas chapinhas livres.
export function badgeUse(mine, drafts = 0) {
  const own = mine.filter((c) => c.badgeOwner == null).length;
  const used = Math.min(BADGES, own + drafts);
  return { own, used, free: BADGES - used, over: Math.max(0, drafts - Math.max(0, BADGES - own)) };
}

// as que vão com chapinha de outra pessoa: as últimas separadas
export const borrowedOf = (drafts, over) => (over > 0 ? drafts.slice(-over) : []);

export const badgeText = (c) => (c?.badgeOwner == null ? "" : c.badgeOwner ? `chapinha de ${c.badgeOwner}` : "chapinha emprestada, sem nome");

const lower = (s) => s.toLocaleLowerCase("pt-BR");
// Sugestões para "Chapinha de quem?": nomes já vistos nas retiradas, menos o da própria pessoa.
export function badgeNames(checkouts, me = "") {
  const names = new Map();
  for (const name of checkouts.flatMap((c) => [c.takenByName, c.badgeOwner])) {
    const text = (name || "").trim();
    if (text && lower(text) !== lower(me.trim()) && !names.has(lower(text))) names.set(lower(text), text);
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
