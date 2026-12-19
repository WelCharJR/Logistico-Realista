// Ferramentas separadas na caixa (ainda sem registro): guardadas neste aparelho, por conta e por
// hangar, para não sumirem ao fechar o app. Sem armazenamento: valem só enquanto a tela está aberta.
const keyOf = (uid, buildingId) => `logistico:caixa:${uid}:${buildingId}`;

export function loadDraft(storage, uid, buildingId) {
  try {
    const list = JSON.parse(storage.getItem(keyOf(uid, buildingId)));
    if (!Array.isArray(list)) return [];
    return list.filter((r) => typeof r?.cabinetId === "string" && typeof r?.toolId === "string").map(({ cabinetId, toolId }) => ({ cabinetId, toolId }));
  } catch {
    return [];
  }
}

export function saveDraft(storage, uid, buildingId, draft) {
  try {
    if (draft.length) storage.setItem(keyOf(uid, buildingId), JSON.stringify(draft));
    else storage.removeItem(keyOf(uid, buildingId));
  } catch { /* navegador sem armazenamento */ }
}
