// Janela modal: o Tab não sai dela. Recebe os elementos focáveis em ordem e o que tem o foco;
// devolve para onde o foco deve ir (ou null: deixa o navegador seguir normalmente).
export function trapTab(focusables, active, shift) {
  if (!focusables.length) return null;
  const first = focusables[0],
    last = focusables[focusables.length - 1];
  if (!focusables.includes(active)) return shift ? last : first;
  if (shift && active === first) return last;
  if (!shift && active === last) return first;
  return null;
}
