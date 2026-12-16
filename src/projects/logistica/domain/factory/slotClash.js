// Antes de juntar duas edições de um hangar (merge3): quando as duas pessoas encheram a mesma caixa
// que estava vazia ("primeira caixa livre" ao cadastrar material) com materiais diferentes, o
// material local vai para uma caixa livre dos dois lados — senão um dos dois sumiria na junção.
// Devolve `local` (a mesma referência) quando não há nada a mover.
const free = (s) => !s?.code;

export function moveClashingFills(base, local, remote) {
  const kanbans = local?.content?.kanbans;
  if (!Array.isArray(kanbans)) return local;
  const find = (data, id) => data?.content?.kanbans?.find?.((k) => k.id === id);
  let changed = false;
  const next = kanbans.map((k) => {
    const b = find(base, k.id), r = find(remote, k.id);
    if (!Array.isArray(k.slots) || !Array.isArray(r?.slots)) return k;
    const slotOf = (list, id) => list?.find((s) => s.id === id);
    let slots = k.slots;
    for (const s of k.slots) {
      const rs = slotOf(r.slots, s.id);
      if (free(s) || free(rs) || rs.code === s.code || !free(slotOf(b?.slots, s.id))) continue;
      const target = slots.find((t) => free(t) && free(slotOf(r.slots, t.id)) && free(slotOf(b?.slots, t.id)));
      if (!target) continue;
      const original = slotOf(b?.slots, s.id) ?? { ...s, code: "", name: "", qty: 0 };
      slots = slots.map((t) => (t.id === target.id ? { ...s, id: target.id } : t.id === s.id ? original : t));
      changed = true;
    }
    return slots === k.slots ? k : { ...k, slots };
  });
  return changed ? { ...local, content: { ...local.content, kanbans: next } } : local;
}
