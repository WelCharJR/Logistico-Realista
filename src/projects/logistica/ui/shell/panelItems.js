import { toolboxNote } from "../tools/toolboxNote.js";

// O que o menu do painel mostra no hangar: rota, materiais, reposição, conferência FOD e a caixa de
// ferramentas. Cada item: { id, label, hint, count, tone: "red" | "amber" | null, on, run }.
// rep, co, toolbox: os contextos; sem um deles (app local, modo editar), o item não aparece.
export function panelItems({ navOpen = false, onOpenNav, onOpenInventory, rep = null, co = null, toolbox = null }) {
  const items = [
    { id: "rota", label: "Rota", hint: "Caminho até o kanban mais perto", count: 0, tone: null, on: navOpen, run: onOpenNav },
    { id: "materiais", label: "Materiais", hint: "Lista do que tem em cada caixa", count: 0, tone: null, on: false, run: onOpenInventory },
  ];
  if (rep?.available) items.push({ id: "reposicao", label: "Reposição", hint: rep.openCount ? `${rep.openCount} na fila` : "Fila vazia", count: rep.openCount, tone: rep.openCount ? "amber" : null, on: rep.panelOpen, run: rep.togglePanel });
  if (co?.activeId && co.summary) {
    const waiting = co.mode === "wait"; // a lista ainda não chegou: nada de "tudo no lugar"
    const { out, overdue } = waiting ? { out: 0, overdue: 0 } : co.summary;
    const late = overdue ? `, ${overdue} ${overdue > 1 ? "atrasadas" : "atrasada"}` : "";
    items.push({ id: "fod", label: "Conferência FOD", hint: waiting ? "Carregando as retiradas…" : out ? `${out} fora${late}` : "Tudo no lugar", count: out, tone: overdue ? "red" : out ? "amber" : null, on: co.panelOpen, run: co.togglePanel });
  }
  if (toolbox?.available) {
    const { isOpen, alert, n, label, note } = toolboxNote(toolbox);
    items.push({ id: "caixa", label, hint: note || "Retirar e devolver ferramentas", count: n, tone: alert ? "amber" : null, on: isOpen, run: () => (isOpen ? toolbox.close() : toolbox.open("aberta")) });
  }
  return items;
}

// Ponto no botão Menu: a pior situação de dentro dele (o número fica no item).
export const menuTone = (items) => (items.some((i) => i.tone === "red") ? "red" : items.some((i) => i.tone === "amber") ? "amber" : null);
