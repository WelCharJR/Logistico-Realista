import { dropFrom } from "../tools/brocario.js";
// Edições do armário pescador sobre o layout do hangar (funções puras: layout -> layout novo).
// Caixas entram e saem só no topo da pilha: as de baixo nunca mudam de número ("Caixa 3" é sempre a
// mesma). As que podem apagar conteúdo devolvem { layout, lost } (caixinhas preenchidas perdidas),
// para o app perguntar antes; as recusadas devolvem { error }.
import { PESCADOR, cellIds, emptyBox, emptyPescador, nextPescadorId } from "./pescador.js";

const listOf = (layout) => layout.pescadores || [];
const withPescador = (layout, id, fn) => ({ ...layout, pescadores: listOf(layout).map((p) => (p.id === id ? fn(p) : p)) });
const withBox = (layout, id, boxId, fn) => withPescador(layout, id, (p) => ({ ...p, boxes: p.boxes.map((b) => (b.id === boxId ? fn(b) : b)) }));

export const filledCount = (box) => (box?.cells || []).filter((c) => c.name || c.code).length;
export const findPescador = (layout, id) => listOf(layout).find((p) => p.id === id) || null;

export function addPescador(layout, name, x = 0, z = 0) {
  const id = nextPescadorId(listOf(layout));
  const pescador = emptyPescador(id, String(name || "").trim() || "Novo pescador", x, z);
  return { id, layout: { ...layout, pescadores: [...listOf(layout), pescador] } };
}

export const renamePescador = (layout, id, name) => withPescador(layout, id, (p) => ({ ...p, name }));
export const rotatePescador = (layout, id, delta) => withPescador(layout, id, (p) => ({ ...p, rotation: ((p.rotation || 0) + delta + 360) % 360 }));
// Sem o armário, o brocário que estava em cima fica no chão, no lugar dele.
export const removePescador = (layout, id) => ({
  ...layout,
  pescadores: listOf(layout).filter((p) => p.id !== id),
  ...(layout.brocarios ? { brocarios: dropFrom(layout.brocarios, findPescador(layout, id)) } : {}),
});

export function addBox(layout, id) {
  const p = findPescador(layout, id);
  if (!p || p.boxes.length >= PESCADOR.maxBoxes) return { error: "max" };
  return { layout: withPescador(layout, id, (q) => ({ ...q, boxes: [...q.boxes, emptyBox(String(q.boxes.length + 1))] })) };
}

export function removeTopBox(layout, id) {
  const p = findPescador(layout, id);
  if (!p || p.boxes.length <= PESCADOR.minBoxes) return { error: "min" };
  return { lost: filledCount(p.boxes.at(-1)), layout: withPescador(layout, id, (q) => ({ ...q, boxes: q.boxes.slice(0, -1) })) };
}

export function setBoxFormat(layout, id, boxId, perSide) {
  const n = Math.min(PESCADOR.maxPerSide, Math.max(PESCADOR.minPerSide, Math.round(Number(perSide)) || PESCADOR.perSide));
  const box = findPescador(layout, id)?.boxes.find((b) => b.id === boxId);
  if (!box) return { layout, lost: 0 };
  const keep = new Set(cellIds(n));
  const lost = box.cells.filter((c) => !keep.has(c.id) && (c.name || c.code)).length;
  const cells = cellIds(n).map((cid) => box.cells.find((c) => c.id === cid) || { id: cid, name: "", code: "" });
  return { lost, layout: withBox(layout, id, boxId, (b) => ({ ...b, perSide: n, cells })) };
}

export const setCell = (layout, id, boxId, cellId, { name = "", code = "" }) =>
  withBox(layout, id, boxId, (b) => ({ ...b, cells: b.cells.map((c) => (c.id === cellId ? { id: c.id, name: String(name).trim(), code: String(code).trim().toUpperCase() } : c)) }));

export const lossQuestion = (boxId, lost) =>
  `A caixa ${boxId} tem ${lost} ${lost === 1 ? "caixinha preenchida que será apagada" : "caixinhas preenchidas que serão apagadas"}. Continuar?`;
