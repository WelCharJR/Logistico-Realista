// Carrinho de reposição: horários fixos por hangar, a qual saída cada item da fila pertence, o fim
// da volta e as baixas devidas. Puro; a duração da volta (que depende do caminho) vem de fora.
export const CART = { speed: 1.5, perBox: 45, days: [1, 2, 3, 4, 5], tzOffsetMin: -180 }; // São Paulo, UTC−3 fixo

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const pad = (n) => String(n).padStart(2, "0");
const shift = CART.tzOffsetMin * 60000;
const wall = (date) => new Date(date.getTime() + shift); // relógio de São Paulo nos campos UTC
export const clock = (date) => `${pad(wall(date).getUTCHours())}:${pad(wall(date).getUTCMinutes())}`;

export function normalizeCart(raw) {
  const times = [...new Set((Array.isArray(raw?.times) ? raw.times : []).filter((t) => TIME.test(t)))].sort();
  const days = Array.isArray(raw?.days) ? [...new Set(raw.days.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort() : CART.days;
  return { times, days };
}

// Primeira saída igual ou depois de `from` (null sem horários ou sem dias).
export function nextDeparture(cart, from) {
  const { times, days } = normalizeCart(cart);
  if (!times.length || !days.length) return null;
  const w = wall(from);
  for (let d = 0; d < 9; d++) {
    const day = new Date(Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() + d));
    if (!days.includes(day.getUTCDay() || 7)) continue;
    for (const t of times) {
      const [h, m] = t.split(":").map(Number);
      const at = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h, m) - shift);
      if (at >= from) return at;
    }
  }
  return null;
}

// Quando o item ficou pronto para ir no carrinho (null: não vai — sugestão, ou caixa já na logística).
export function readyAt(item) {
  if (item.kind === "sugestao" || item.status === "recolhido") return null;
  if (item.status === "pronto") return new Date(item.request?.updated_at || item.createdAt);
  if (!item.request) return item.dueAt ? new Date(item.dueAt) : null;
  return new Date(item.request.created_at || item.createdAt);
}

export const cartDuration = (lengthM, boxes) => lengthM / CART.speed + CART.perBox * boxes;

// Voltas com itens: [{ departAt, endAt, items }], em ordem de saída.
// durationOf(items, departAt) → segundos
export function cartRounds(cart, items, now, durationOf) {
  const by = new Map();
  for (const it of items) {
    const ready = readyAt(it);
    const at = ready && nextDeparture(cart, ready);
    if (!at) continue;
    const k = at.getTime();
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(it);
  }
  return [...by.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([k, its]) => ({ departAt: new Date(k), endAt: new Date(k + Math.round(durationOf(its, new Date(k)) * 1000)), items: its }));
}

// Baixas devidas: voltas que já terminaram.
export function settleDue(rounds, now) {
  return rounds
    .filter((r) => r.endAt <= now)
    .flatMap((r) =>
      r.items.map((item) => ({
        item,
        action: item.targetKind === "kanban" ? "attend" : item.status === "pronto" ? "return" : "pickUp",
        roundAt: r.departAt.toISOString(),
        deliveredAt: r.endAt.toISOString(),
      })),
    );
}

export const roundOf = (item, rounds) => rounds.find((r) => r.items.some((i) => i.key === item.key)) || null;
export const canCancelNow = (item, rounds, now) => !(roundOf(item, rounds)?.departAt <= now);

// Voltas de hangares diferentes que se cruzam (é um carrinho só).
export function cartOverlaps(plans) {
  const all = plans.flatMap((p) => p.rounds.map((r) => ({ id: p.buildingId, r })));
  const out = [];
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (a.id !== b.id && a.r.departAt < b.r.endAt && b.r.departAt < a.r.endAt) out.push({ a: a.id, b: b.id, at: clock(a.r.departAt < b.r.departAt ? b.r.departAt : a.r.departAt) });
    }
  return out;
}

export function cartSummary(cart, rounds, now) {
  const going = rounds.find((r) => r.departAt <= now && now < r.endAt);
  if (going) return `Carrinho passando · termina ${clock(going.endAt)}`;
  const next = nextDeparture(cart, now);
  if (!next) return "Sem horário de carrinho";
  const r = rounds.find((x) => x.departAt.getTime() === next.getTime());
  const n = r ? r.items.length : 0;
  return `Próximo carrinho: ${clock(next)} · ${n ? `${n} caixa${n > 1 ? "s" : ""}` : "sem pedidos"}`;
}
