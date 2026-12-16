// Bolhas de ação do celular: o que cada objeto tocado oferece e onde a bolha fica na tela.
const VIEW = { kanban: ["Ver conteúdo", "Ir até"], cabinet: ["Ver ferramentas", "Ir até"], brocario: ["Ver brocas", "Ir até"], pescador: ["Ver caixas", "Ir até"], room: ["Ver sala", "Ir até"], area: ["Ir até"], station: ["Ver estação", "Ir até"], path: [] };
const EDIT = { kanban: ["Mover", "Apagar"], cabinet: ["Mover", "Apagar"], brocario: ["Mover", "Apagar"], pescador: ["Mover", "Apagar"], room: ["Mover", "Apagar"], area: ["Mover", "Editar", "Apagar"], station: ["Mover", "Apagar"], path: ["Editar", "Apagar"] };

export function actionsFor(kind, editing) {
  if (!(kind in VIEW)) return [];
  return [...VIEW[kind], ...(editing ? EDIT[kind] : [])];
}

const GAP = 12,
  EDGE = 8;

// anchor: { x, y (topo do objeto na tela), bottom? (base dele) }; size: tamanho da bolha; viewport:
// { w, h, top, bottom } (top = fim da barra de cima). Acima do objeto, centralizada e presa na tela;
// sem espaço em cima, embaixo do objeto INTEIRO (de perto, embaixo do topo é em cima da estante).
export function bubbleAt(anchor, size, viewport) {
  const x = Math.min(viewport.w - EDGE - size.w, Math.max(EDGE, anchor.x - size.w / 2));
  const above = anchor.y - GAP - size.h;
  if (above >= viewport.top) return { x, y: above, below: false };
  return { x, y: Math.min(viewport.bottom - size.h, (anchor.bottom ?? anchor.y) + GAP), below: true };
}
