// O que cada botão da fila grava: { insert } (linha nova) ou { update: { id, patch } }, e o efeito
// na fábrica (`effect`: "fill" enche a caixa do kanban; "return" devolve a caixa do pescador).
const STATUS = { cancel: "cancelado", pickUp: "recolhido", attend: "atendido" };

export function newRequest(target, label) {
  return { building_id: target.buildingId, target_kind: target.targetKind, target_id: target.targetId, box_id: target.boxId, source: "pedido", status: "aberto", period: null, label };
}

export function actionFor(item, action) {
  const status = STATUS[action];
  if (!status) throw new Error(`ação desconhecida: ${action}`);
  const effect = action === "attend" ? (item.targetKind === "kanban" ? "fill" : "return") : null;
  if (item.request) return { update: { id: item.request.id, patch: { status } }, effect };
  // recorrente calculado ou sugestão: o registro nasce já com o status final
  const insert = { ...newRequest(item, item.label), source: item.kind === "recorrente" ? "recorrente" : "pedido", period: item.kind === "recorrente" ? item.period : null, status };
  return { insert, effect };
}
