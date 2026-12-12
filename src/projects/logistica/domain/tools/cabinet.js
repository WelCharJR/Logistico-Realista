// Gaveteiro de ferramentas: medidas, criação, normalização e validação (dados crus de backup).
// Estrutura: { id: "G-NN", name, x, z, rotation, drawers: [{ id: "1".."7", depth, tools: [tool] }] }
// tool: { id: "<gaveta>-NN", type, size?, code, name, out: null|{ who, since }, calibratedAt, calibrationDays }
// (caixa de estampos: + stamps, um estampo por posição; ver rivetSets.js)
import { stampsOf } from "./rivetSets.js";

export const CABINET = {
  w: 1.1,
  d: 0.6,
  h: 1.0,
  inner: { w: 1.02, d: 0.52 },
  drawerHeight: { rasa: 0.06, funda: 0.14 },
  drawers: ["rasa", "rasa", "rasa", "rasa", "rasa", "funda", "funda"],
};

const pad = (n) => String(n).padStart(2, "0");

export const emptyCabinet = (id, name, x = 0, z = 0) => ({
  id,
  name,
  x,
  z,
  rotation: 0,
  drawers: CABINET.drawers.map((depth, i) => ({ id: String(i + 1), depth, tools: [] })),
});

export function nextCabinetId(cabinets) {
  const used = new Set((cabinets || []).map((c) => c.id));
  let n = 1;
  while (used.has("G-" + pad(n))) n++;
  return "G-" + pad(n);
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
  return {
    ...t,
    type: text(t.type),
    code: text(t.code),
    name: text(t.name),
    out: t.out && typeof t.out.who === "string" && t.out.who ? { who: t.out.who, since: text(t.out.since) } : null,
    calibratedAt: typeof t.calibratedAt === "string" ? t.calibratedAt : null,
    calibrationDays: Number(t.calibrationDays) > 0 ? Number(t.calibrationDays) : null,
    ...(t.type === "caixa-estampos" ? { stamps: stampsOf(t) } : {}),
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
    drawers: CABINET.drawers.map((depth, i) => {
      const id = String(i + 1);
      const d = saved.find((s) => s?.id === id);
      const tools = Array.isArray(d?.tools) ? d.tools.filter((t) => t && typeof t.id === "string" && t.id) : [];
      return { id, depth, tools: tools.map(normalizeTool) };
    }),
  };
}

export function validCabinet(raw) {
  if (!raw || typeof raw.id !== "string" || typeof raw.name !== "string") return false;
  if (!Number.isFinite(raw.x) || !Number.isFinite(raw.z)) return false;
  if (!Array.isArray(raw.drawers) || raw.drawers.length !== CABINET.drawers.length) return false;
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
