import { normalizeRecurring } from "../replenish/recurring.js";
// Armário pescador: armário pequeno com caixas empilhadas (1 = a de baixo); cada caixa tem 2 lados
// de caixinhas (A e B). Na tampa de cada caixinha: nome do conteúdo e código do material (o mesmo
// do kanban). Sem quantidade: ninguém atualizaria no dia a dia.
// Estrutura: { id: "PE-NN", name, x, z, rotation, boxes: [{ id: "1".."N", perSide, cells: [{ id: "A1", name, code }] }] }

export const PESCADOR = {
  w: 0.9,
  d: 0.45,
  feet: 0.08, // rodízios
  floor: 0.018, // fundo do armário (a pilha começa em cima dele)
  boxH: 0.09,
  perLevel: 2, // duas pilhas lado a lado (1 e 2 embaixo, esquerda e direita; 3 e 4 em cima delas)
  gap: 0.002, // empilhadas: uma encosta na outra
  headroom: 0.06, // espaço em cima da pilha para levantar as caixas de cima
  top: 0.025,
  minBoxes: 1,
  maxBoxes: 20,
  boxes: 10,
  perSide: 5,
  minPerSide: 3,
  maxPerSide: 8,
};

const pad = (n) => String(n).padStart(2, "0");
const text = (v) => (typeof v === "string" ? v.trim() : "");
const clampSide = (n) => Math.min(PESCADOR.maxPerSide, Math.max(PESCADOR.minPerSide, Math.round(Number(n)) || PESCADOR.perSide));

const levelsOf = (boxCount) => Math.ceil(boxCount / PESCADOR.perLevel);
export const pescadorHeight = (boxCount) => PESCADOR.feet + PESCADOR.floor + levelsOf(boxCount) * (PESCADOR.boxH + PESCADOR.gap) + PESCADOR.headroom + PESCADOR.top;

export const cellIds = (perSide) => ["A", "B"].flatMap((side) => Array.from({ length: perSide }, (_, i) => side + (i + 1)));

export const emptyBox = (id, perSide = PESCADOR.perSide) => ({ id, perSide, cells: cellIds(perSide).map((c) => ({ id: c, name: "", code: "" })) });

export const emptyPescador = (id, name, x = 0, z = 0) => ({
  id,
  name,
  x,
  z,
  rotation: 0,
  boxes: Array.from({ length: PESCADOR.boxes }, (_, i) => emptyBox(String(i + 1))),
});

export function nextPescadorId(list) {
  const used = new Set((list || []).map((p) => p.id));
  let n = 1;
  while (used.has("PE-" + pad(n))) n++;
  return "PE-" + pad(n);
}

function normalizeBox(raw, index) {
  const perSide = clampSide(raw?.perSide);
  const saved = Array.isArray(raw?.cells) ? raw.cells : [];
  const cells = cellIds(perSide).map((id) => {
    const c = saved.find((s) => s?.id === id);
    return { id, name: text(c?.name), code: text(c?.code) };
  });
  return { id: String(index + 1), perSide, cells };
}

export function normalizePescador(raw) {
  const num = (v) => (Number.isFinite(v) ? v : 0);
  const boxes = Array.isArray(raw?.boxes) && raw.boxes.length ? raw.boxes.slice(0, PESCADOR.maxBoxes).map(normalizeBox) : emptyPescador("", "").boxes;
  const recurring = raw?.recurring ? { recurring: normalizeRecurring(raw.recurring) } : {};
  return { ...raw, id: typeof raw?.id === "string" ? raw.id : "", name: typeof raw?.name === "string" ? raw.name : "", x: num(raw?.x), z: num(raw?.z), rotation: num(raw?.rotation), boxes, ...recurring };
}

// Dados crus de um backup: recusa o que a normalização esconderia (sem caixas, caixas sem caixinhas).
export function validPescador(raw) {
  if (!raw || typeof raw.id !== "string" || typeof raw.name !== "string" || !Number.isFinite(raw.x) || !Number.isFinite(raw.z)) return false;
  if (!Array.isArray(raw.boxes) || raw.boxes.length < PESCADOR.minBoxes || raw.boxes.length > PESCADOR.maxBoxes) return false;
  return raw.boxes.every((b) => b && Array.isArray(b.cells));
}
