// O que um toque na cena faz no celular (camera mode). ctx: { selected, contentId, openCabinetId, openPescadorId, boxOpen }.
//   deselect: chão/céu — tira a seleção e fecha a folha;
//   openBox: caixa de um kanban (seleciona o kanban e a caixa); openDrawer: gaveta do gaveteiro aberto
//   ou caixa do pescador selecionado (o app decide pelo id);
//   select: escolhe o objeto; se a folha mostrava outro, fecha (ela não pode agir sobre o errado).
export function routeTap(hit, { contentId = null, openCabinetId = null, openPescadorId = null, boxOpen = false }) {
  if (!hit || hit.floor) return { type: "deselect", closeContent: true };
  // caixa de kanban: seleciona o kanban e mostra a caixa (a cena a puxa para fora, como no PC)
  if (hit.kind === "kanban" && hit.slotId) return { type: "openBox", id: hit.id, slotId: hit.slotId, closeContent: !!contentId && contentId !== hit.id };
  // com a caixa de ferramentas aberta a gaveta abre no primeiro toque, sem escolher o gaveteiro antes
  if (hit.kind === "cabinet" && hit.drawerId && (boxOpen || openCabinetId === hit.id)) return { type: "openDrawer", id: hit.id, drawerId: hit.drawerId, toolId: hit.toolId ?? null };
  if (hit.kind === "pescador" && hit.drawerId && openPescadorId === hit.id) return { type: "openDrawer", id: hit.id, drawerId: hit.drawerId, toolId: hit.toolId ?? null };
  return { type: "select", id: hit.id, closeContent: !!contentId && contentId !== hit.id };
}
