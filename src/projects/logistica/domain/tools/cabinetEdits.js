// Edições do gaveteiro sobre o layout do hangar (funções puras: layout -> layout novo).
// As que podem ser recusadas devolvem { layout } ou { error: "alta" | "cheia" } (motivo de canAdd).
import { emptyCabinet, nextCabinetId, nextToolId } from "./cabinet.js";
import { canAdd } from "./drawerLayout.js";
import { TOOL_TYPES, defaultSize } from "./toolTypes.js";

const cabinetsOf = (layout) => layout.cabinets || [];
const withCabinet = (layout, id, fn) => ({ ...layout, cabinets: cabinetsOf(layout).map((c) => (c.id === id ? fn(c) : c)) });
const withDrawers = (layout, cabinetId, fn) => withCabinet(layout, cabinetId, (c) => ({ ...c, drawers: c.drawers.map(fn) }));
const withTool = (layout, cabinetId, toolId, fn) =>
  withDrawers(layout, cabinetId, (d) => (d.tools.some((t) => t.id === toolId) ? { ...d, tools: d.tools.map((t) => (t.id === toolId ? fn(t) : t)) } : d));

// { cabinet, drawer, tool } ou null
export function findTool(layout, cabinetId, toolId) {
  const cabinet = cabinetsOf(layout).find((c) => c.id === cabinetId);
  for (const drawer of cabinet?.drawers || []) {
    const tool = drawer.tools.find((t) => t.id === toolId);
    if (tool) return { cabinet, drawer, tool };
  }
  return null;
}

export function addCabinet(layout, name, x = 0, z = 0) {
  const id = nextCabinetId(cabinetsOf(layout));
  const cabinet = emptyCabinet(id, String(name || "").trim() || "Novo gaveteiro", x, z);
  return { id, layout: { ...layout, cabinets: [...cabinetsOf(layout), cabinet] } };
}

export const renameCabinet = (layout, id, name) => withCabinet(layout, id, (c) => ({ ...c, name }));
export const rotateCabinet = (layout, id, delta) => withCabinet(layout, id, (c) => ({ ...c, rotation: ((c.rotation || 0) + delta + 360) % 360 }));
export const removeCabinet = (layout, id) => ({ ...layout, cabinets: cabinetsOf(layout).filter((c) => c.id !== id) });

export function addTool(layout, cabinetId, drawerId, { type, size, code = "", name = "" }) {
  const drawer = cabinetsOf(layout).find((c) => c.id === cabinetId)?.drawers.find((d) => d.id === drawerId);
  if (!drawer) return { error: "cheia" };
  const tool = {
    id: nextToolId(drawer),
    type,
    size: size || defaultSize(type),
    code: code.trim(),
    name: name.trim(),
    out: null,
    calibratedAt: null,
    calibrationDays: TOOL_TYPES[type]?.calibrationDays ?? null,
  };
  const fit = canAdd(drawer, tool);
  if (!fit.ok) return { error: fit.reason };
  return { toolId: tool.id, layout: withDrawers(layout, cabinetId, (d) => (d.id === drawerId ? { ...d, tools: [...d.tools, tool] } : d)) };
}

// patch: code, name, type, size, calibrationDays. Mudar tipo ou tamanho confere se ainda cabe.
export function updateTool(layout, cabinetId, toolId, patch) {
  const found = findTool(layout, cabinetId, toolId);
  if (!found) return { layout };
  const next = { ...found.tool, ...patch };
  if ("calibrationDays" in patch) next.calibrationDays = Number(patch.calibrationDays) > 0 ? Number(patch.calibrationDays) : null;
  if (patch.type !== undefined || patch.size !== undefined) {
    if (patch.type !== undefined && patch.size === undefined) next.size = defaultSize(next.type);
    const fit = canAdd({ ...found.drawer, tools: found.drawer.tools.filter((t) => t.id !== toolId) }, next);
    if (!fit.ok) return { error: fit.reason };
  }
  return { layout: withTool(layout, cabinetId, toolId, () => next) };
}

export const removeTool = (layout, cabinetId, toolId) => withDrawers(layout, cabinetId, (d) => ({ ...d, tools: d.tools.filter((t) => t.id !== toolId) }));

export function checkOut(layout, cabinetId, toolId, who, now = Date.now()) {
  const name = String(who || "").trim();
  if (!name) return layout;
  return withTool(layout, cabinetId, toolId, (t) => ({ ...t, out: { who: name, since: new Date(now).toISOString() } }));
}
export const checkIn = (layout, cabinetId, toolId) => withTool(layout, cabinetId, toolId, (t) => ({ ...t, out: null }));
export const calibrate = (layout, cabinetId, toolId, now = Date.now()) =>
  withTool(layout, cabinetId, toolId, (t) => ({ ...t, calibratedAt: new Date(now).toISOString(), calibrationDays: t.calibrationDays ?? TOOL_TYPES[t.type]?.calibrationDays ?? 180 }));
