// O que um toque na cena faz no celular (camera mode). ctx: { selected, contentId, openCabinetId }.
//   deselect: chão/céu — tira a seleção e fecha a folha;
//   openBox: caixa de um kanban (seleciona o kanban e a caixa); openDrawer: gaveta do gaveteiro aberto;
//   select: escolhe o objeto; se a folha mostrava outro, fecha (ela não pode agir sobre o errado).
export function routeTap(hit, { selected, contentId = null, openCabinetId = null }) {
  if (!hit || hit.floor) return { type: "deselect", closeContent: true };
  // caixa de kanban: seleciona o kanban e mostra a caixa (a cena a puxa para fora, como no PC)
  if (hit.kind === "kanban" && hit.slotId) return { type: "openBox", id: hit.id, slotId: hit.slotId, closeContent: !!contentId && contentId !== hit.id };
  if (hit.kind === "cabinet" && hit.drawerId && openCabinetId === hit.id) return { type: "openDrawer", id: hit.id, drawerId: hit.drawerId, toolId: hit.toolId ?? null };
  return { type: "select", id: hit.id, closeContent: !!contentId && contentId !== hit.id };
}
