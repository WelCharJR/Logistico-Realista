// Gaveteiro de ferramentas: medidas, criação, normalização e validação (dados crus de backup).
// Estrutura: { id: "G-NN", name, x, z, rotation, drawers: [{ id: "1".."7", depth, tools: [tool] }] }
// tool: { id: "<gaveta>-NN", type, size?, code, name, out: null|{ who, since, badge? }, calibratedAt, calibrationDays }
// (caixa de estampos: + stamps, um estampo por posição; ver rivetSets.js)
// Quadro de ferramentas (model: "quadro", id "Q-NN"): o mesmo dado, com duas áreas no lugar das
// gavetas: "quadro" (ferramentas penduradas em ganchos, na frente da sombra) e "prateleira" (a bandeja
// de baixo, para as grandes e a caixa de estampos).
import { isSetCase, stampsOf } from "./rivetSets.js";

export const CABINET = {
  w: 1.1,
  d: 0.6,
  h: 1.0,
  inner: { w: 1.02, d: 0.52 },
  drawerHeight: { rasa: 0.06, funda: 0.14 },
  drawers: ["rasa", "rasa", "rasa", "rasa", "rasa", "funda", "funda"],
};

// Quadro de pé, levemente inclinado para trás, descendo até perto do chão; no pé o painel dobra para
// trás e vira uma prateleira reta. Medidas de cada área (onde as ferramentas se arrumam):
// w = largura, d = altura no quadro (ou fundo na prateleira), h = o quanto a ferramenta pode ter de
// espessura (afastada do quadro) ou de altura (na prateleira). half = meia-medida no chão (os pés vão
// de 0,5 m atrás a 0,3 m na frente do pé do painel).
export const BOARD = {
  half: { halfX: 0.7, halfZ: 0.5 },
  tilt: 12, // graus
  area: { quadro: { w: 1.2, d: 1.4, h: 0.09 }, prateleira: { w: 1.2, d: 0.27, h: 0.2 } },
  areas: ["quadro", "prateleira"],
};
// só cabem na prateleira (não penduram em gancho)
export const SHELF_ONLY = new Set(["caixa-estampos", "caixa-squeezer"]);

export const isBoard = (c) => c?.model === "quadro";
// vista de frente para o quadro inteiro: mira no meio do painel (y, e z para trás do pé, local)
export const BOARD_VIEW = { y: 0.85, z: -0.15, radius: 2.9 };
// nome da área para a tela: "Gaveta 3", ou "Quadro" / "Prateleira" no quadro de ferramentas
export const areaName = (drawerId) => ({ quadro: "Quadro", prateleira: "Prateleira" })[drawerId] ?? "Gaveta " + drawerId;
const areasOf = (model) => (model === "quadro" ? BOARD.areas.map((id) => ({ id, depth: id })) : CABINET.drawers.map((depth, i) => ({ id: String(i + 1), depth })));

const pad = (n) => String(n).padStart(2, "0");

export const emptyCabinet = (id, name, x = 0, z = 0, model = null) => ({
  id,
  name,
  x,
  z,
  rotation: 0,
  ...(model === "quadro" ? { model } : {}),
  drawers: areasOf(model).map((a) => ({ ...a, tools: [] })),
});

export function nextCabinetId(cabinets, prefix = "G-") {
  const used = new Set((cabinets || []).map((c) => c.id));
  let n = 1;
  while (used.has(prefix + pad(n))) n++;
  return prefix + pad(n);
}

export function nextToolId(drawer) {
  const used = new Set((drawer.tools || []).map((t) => t.id));
  let n = 1;
  while (used.has(drawer.id + "-" + pad(n))) n++;
  return drawer.id + "-" + pad(n);
}

const text = (v) => (typeof v === "string" ? v : "");
const num = (v) => (Number.isFinite(v) ? v : 0);

function normalizeTool(t) {
  const { at, ...rest } = t;
  return {
    ...rest,
    type: text(t.type),
    code: text(t.code),
    name: text(t.name),
    out: t.out && typeof t.out.who === "string" && t.out.who ? { who: t.out.who, since: text(t.out.since), ...(typeof t.out.badge === "string" ? { badge: t.out.badge } : {}) } : null,
    calibratedAt: typeof t.calibratedAt === "string" ? t.calibratedAt : null,
    calibrationDays: Number(t.calibrationDays) > 0 ? Number(t.calibrationDays) : null,
    ...(isSetCase(t.type) ? { stamps: stampsOf(t) } : {}),
    ...(Number.isFinite(at?.x) && Number.isFinite(at?.z) ? { at: { x: at.x, z: at.z } } : {}), // lugar escolhido no quadro
  };
}

export function normalizeCabinet(raw) {
  const saved = Array.isArray(raw?.drawers) ? raw.drawers : [];
  return {
    ...raw,
    id: text(raw?.id),
    name: text(raw?.name),
    x: num(raw?.x),
    z: num(raw?.z),
    rotation: Number(raw?.rotation) || 0,
    ...(isBoard(raw) ? { model: "quadro" } : {}),
    drawers: areasOf(raw?.model).map(({ id, depth }) => {
      const d = saved.find((s) => s?.id === id);
      const tools = Array.isArray(d?.tools) ? d.tools.filter((t) => t && typeof t.id === "string" && t.id) : [];
      return { id, depth, tools: tools.map(normalizeTool) };
    }),
  };
}

export function validCabinet(raw) {
  if (!raw || typeof raw.id !== "string" || typeof raw.name !== "string") return false;
  if (!Number.isFinite(raw.x) || !Number.isFinite(raw.z)) return false;
  if (!Array.isArray(raw.drawers) || raw.drawers.length !== areasOf(raw.model).length) return false;
  const ids = new Set();
  for (const d of raw.drawers) {
    if (!d || !Array.isArray(d.tools)) return false;
    for (const t of d.tools) {
      if (!t || typeof t.id !== "string" || ids.has(t.id)) return false;
      ids.add(t.id);
      if (t.out != null && !(typeof t.out.who === "string" && t.out.who)) return false;
    }
  }
  return true;
}
