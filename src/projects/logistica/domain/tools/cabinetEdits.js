// Edições do gaveteiro sobre o layout do hangar (funções puras: layout -> layout novo).
// As que podem ser recusadas devolvem { layout } ou { error: "alta" | "cheia" } (motivo de canAdd).
import { emptyCabinet, nextCabinetId, nextToolId } from "./cabinet.js";
import { boardSpots, canAdd, fitsAt } from "./drawerLayout.js";
import { TOOL_TYPES, defaultSize, toolSize } from "./toolTypes.js";

// A distribuição segue a ordem das ferramentas: tirar ou trocar uma pode empurrar outra para fora.
// Devolve as ferramentas numa ordem em que todas cabem (a atual, ou das mais fundas para as mais
// rasas) ou null se nenhuma servir.
function arrange(drawer, tools) {
  if (!boardSpots({ ...drawer, tools }).overflow.length) return tools;
  const sorted = [...tools].sort((a, b) => toolSize(b).d - toolSize(a).d || toolSize(b).w - toolSize(a).w);
  return boardSpots({ ...drawer, tools: sorted }).overflow.length ? null : sorted;
}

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

// model "quadro": quadro de ferramentas (id Q-NN)
export function addCabinet(layout, name, x = 0, z = 0, model = null) {
  const board = model === "quadro";
  const id = nextCabinetId(cabinetsOf(layout), board ? "Q-" : "G-");
  const cabinet = emptyCabinet(id, String(name || "").trim() || (board ? "Novo quadro" : "Novo gaveteiro"), x, z, model);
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
    // a troca no lugar dela não pode tirar o lugar de outra ferramenta
    const tools = arrange(found.drawer, found.drawer.tools.map((t) => (t.id === toolId ? next : t)));
    if (!tools) return { error: "cheia" };
    return { layout: withDrawers(layout, cabinetId, (d) => (d.id === found.drawer.id ? { ...d, tools } : d)) };
  }
  return { layout: withTool(layout, cabinetId, toolId, () => next) };
}

export const removeTool = (layout, cabinetId, toolId) =>
  withDrawers(layout, cabinetId, (d) => {
    const tools = d.tools.filter((t) => t.id !== toolId);
    return { ...d, tools: arrange(d, tools) || tools };
  });

// badge: de quem é a chapinha emprestada (badges.js); null = a própria
export function checkOut(layout, cabinetId, toolId, who, now = Date.now(), badge = null) {
  const name = String(who || "").trim();
  if (!name) return layout;
  return withTool(layout, cabinetId, toolId, (t) => ({ ...t, out: { who: name, since: new Date(now).toISOString(), ...(badge === null ? {} : { badge }) } }));
}
export const checkIn = (layout, cabinetId, toolId) => withTool(layout, cabinetId, toolId, (t) => ({ ...t, out: null }));
export const calibrate = (layout, cabinetId, toolId, now = Date.now()) =>
  withTool(layout, cabinetId, toolId, (t) => ({ ...t, calibratedAt: new Date(now).toISOString(), calibrationDays: t.calibrationDays ?? TOOL_TYPES[t.type]?.calibrationDays ?? 180 }));

// Quadro: arrastou a ferramenta para at = { x, z }. Recusa ({ error: "ocupado" }) se encostar noutra
// ou sair da área; senão todas da área guardam o lugar de agora (as outras não pulam) e ela o novo.
export function placeTool(layout, cabinetId, toolId, at) {
  const found = findTool(layout, cabinetId, toolId);
  if (!found) return { layout };
  const r = (v) => Math.round(v * 200) / 200; // meio centímetro
  const target = { x: r(at.x), z: r(at.z) };
  if (!fitsAt(found.drawer, toolId, target)) return { error: "ocupado" };
  const spots = new Map(boardSpots(found.drawer).spots.map((s) => [s.toolId, { x: r(s.x), z: r(s.z) }]));
  const tools = found.drawer.tools.map((t) => (t.id === toolId ? { ...t, at: target } : spots.has(t.id) ? { ...t, at: spots.get(t.id) } : t));
  return { layout: withDrawers(layout, cabinetId, (d) => (d.id === found.drawer.id ? { ...d, tools } : d)) };
}
