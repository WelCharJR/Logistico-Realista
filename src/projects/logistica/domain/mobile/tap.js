// O que um toque na cena faz no celular (camera mode). ctx: { selected, contentId, openCabinetId }.
//   deselect: chão/céu — tira a seleção e fecha a folha;
//   openBox / openDrawer: caixa do kanban já selecionado, gaveta do gaveteiro já aberto;
//   select: escolhe o objeto; se a folha mostrava outro, fecha (ela não pode agir sobre o errado).
export function routeTap(hit, { selected, contentId = null, openCabinetId = null }) {
  if (!hit || hit.floor) return { type: "deselect", closeContent: true };
  if (hit.kind === "kanban" && hit.slotId && selected === hit.id) return { type: "openBox", id: hit.id, slotId: hit.slotId };
  if (hit.kind === "cabinet" && hit.drawerId && openCabinetId === hit.id) return { type: "openDrawer", id: hit.id, drawerId: hit.drawerId, toolId: hit.toolId ?? null };
  return { type: "select", id: hit.id, closeContent: !!contentId && contentId !== hit.id };
}
