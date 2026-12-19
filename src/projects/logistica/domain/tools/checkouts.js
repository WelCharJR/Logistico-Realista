// Retiradas de ferramentas (controle contra FOD). Duas fontes viram um estado só: as linhas da
// tabela tool_checkouts (nuvem) e o campo `out` antigo das ferramentas (app local ou marcação antiga).
// Sem React, para testar no Node.
import { areaOfItem, areaTitle } from "../hangar/areaMembers.js";
import { toolStatus } from "./toolStatus.js";

export const OVERDUE_HOURS = 12;
const HOUR = 3600e3;
const EDITORS = new Set(["local", "editor", "admin"]);

export const toolKey = (buildingId, cabinetId, toolId) => `${buildingId}|${cabinetId}|${toolId}`;
const labelOf = (tool) => [tool.code, tool.name].filter(Boolean).join(" ") || tool.id;

export function fromRow(r) {
  return {
    id: r.id,
    key: toolKey(r.building_id, r.cabinet_id, r.tool_id),
    buildingId: r.building_id,
    cabinetId: r.cabinet_id,
    toolId: r.tool_id,
    toolLabel: r.tool_label || r.tool_id,
    areaId: r.area_id || null,
    areaName: r.area_name || "",
    takenBy: r.taken_by || null,
    takenByName: r.taken_by_name || "",
    takenAt: r.taken_at,
    returnedAt: r.returned_at || null,
    returnedByName: r.returned_by_name || "",
    badgeOwner: r.badge_owner_name ?? null, // chapinha emprestada (badges.js)
    legacy: false,
  };
}

const toolsOf = (layout) => (layout?.cabinets || []).flatMap((cabinet) => (cabinet.drawers || []).flatMap((drawer) => (drawer.tools || []).map((tool) => ({ cabinet, tool }))));

// Ferramentas marcadas com o `out` antigo ("Quem pegou?" digitado): área = a do gaveteiro.
export function legacyCheckouts(layout, buildingId) {
  return toolsOf(layout)
    .filter(({ tool }) => tool.out)
    .map(({ cabinet, tool }) => {
      const area = areaOfItem(layout, cabinet.id);
      const key = toolKey(buildingId, cabinet.id, tool.id);
      return { id: "antigo:" + key, key, buildingId, cabinetId: cabinet.id, toolId: tool.id, toolLabel: labelOf(tool), areaId: area?.id || null, areaName: area ? areaTitle(area) : "", takenBy: null, takenByName: tool.out.who, takenAt: tool.out.since, returnedAt: null, returnedByName: "", badgeOwner: tool.out.badge ?? null, legacy: true };
    });
}

// Map chave -> retirada aberta, do prédio: as da nuvem e, onde não há nenhuma, as antigas.
export function openCheckouts(layout, buildingId, rows = []) {
  const open = new Map();
  for (const r of rows) if (r.building_id === buildingId && !r.returned_at) open.set(toolKey(r.building_id, r.cabinet_id, r.tool_id), fromRow(r));
  for (const c of legacyCheckouts(layout, buildingId)) if (!open.has(c.key)) open.set(c.key, c);
  return open;
}

export function outInfo(c, now = Date.now()) {
  const since = Date.parse(c.takenAt);
  const ms = Number.isFinite(since) ? Math.max(0, now - since) : 0;
  return { who: c.takenByName, areaName: c.areaName, hours: Math.floor(ms / HOUR), overdue: ms > OVERDUE_HOURS * HOUR, legacy: c.legacy };
}

export function takeProblem(tool, open, key, now = Date.now()) {
  const c = open.get(key);
  if (c) return `Já retirada por ${c.takenByName || "outra pessoa"}.`;
  if (toolStatus(tool, now).calibration?.status === "expired") return "Calibração vencida — não retire.";
  return null;
}

// Quem retirou devolve a própria; editor e administrador devolvem qualquer uma (e as antigas).
export const canGiveBack = (c, { role, uid }) => EDITORS.has(role) || (!c.legacy && !!uid && c.takenBy === uid);

export const WAIT_PROBLEM = "Sem a lista de retiradas agora: tente remover de novo em instantes.";

// "local": sem nuvem ou sem a tabela ainda ("Quem pegou?" digitado, como antes); "cloud": lista
// carregada; "wait": carregando ou sem rede — nada de retirar, devolver ou remover às cegas.
export const checkoutMode = (cloudOn, status) => (!cloudOn || status === "missing" ? "local" : status === "ready" ? "cloud" : "wait");

// waiting: a lista da nuvem ainda não chegou (não dá para saber o que está fora)
export function removalProblem(layout, buildingId, open, { cabinetId, toolId = null }, { waiting = false } = {}) {
  if (waiting) return WAIT_PROBLEM;
  const prefix = toolKey(buildingId, cabinetId, "");
  const out = toolId ? open.has(toolKey(buildingId, cabinetId, toolId)) : [...open.keys()].some((k) => k.startsWith(prefix));
  return out ? "Devolva as ferramentas antes de remover." : null;
}

// Conferência: todas as áreas do hangar (vazias também), depois áreas que já não existem e "Sem área".
export function fodByArea(layout, buildingId, open, now = Date.now()) {
  const found = new Map(toolsOf(layout).map(({ cabinet, tool }) => [toolKey(buildingId, cabinet.id, tool.id), { cabinet, tool }]));
  const groups = new Map((layout?.areas || []).map((a) => [a.id, { areaId: a.id, name: areaTitle(a), type: a.type, removedArea: false, items: [] }]));
  const extra = new Map();
  for (const c of open.values()) {
    let g = c.areaId ? groups.get(c.areaId) || extra.get(c.areaId) : extra.get(null);
    if (!g) {
      g = c.areaId ? { areaId: c.areaId, name: c.areaName || c.areaId, type: null, removedArea: true, items: [] } : { areaId: null, name: "Sem área", type: null, removedArea: false, items: [] };
      extra.set(c.areaId, g);
    }
    const hit = found.get(c.key);
    const info = outInfo(c, now);
    g.items.push({ checkout: c, cabinet: hit?.cabinet || null, tool: hit?.tool || null, removed: !hit, hours: info.hours, overdue: info.overdue });
  }
  const tail = [...extra.values()].sort((a, b) => (a.areaId === null) - (b.areaId === null));
  return [...groups.values(), ...tail].map((g) => ({ ...g, items: g.items.sort((a, b) => b.hours - a.hours), overdue: g.items.filter((i) => i.overdue).length }));
}

export const fodSummary = (groups) => ({ out: groups.reduce((n, g) => n + g.items.length, 0), overdue: groups.reduce((n, g) => n + g.overdue, 0) });

// Só para mostrar (3D, card e lista da gaveta): a ferramenta fora ganha `out`; o layout salvo não muda.
// A retirada da nuvem vence a marcação antiga da mesma ferramenta (nome e hora iguais em todo lugar).
export function cabinetWithCheckouts(cabinet, buildingId, open) {
  const outOf = (t) => {
    const c = open?.get(toolKey(buildingId, cabinet.id, t.id));
    if (!c || c.legacy || (t.out?.who === c.takenByName && t.out?.since === c.takenAt)) return null;
    return { who: c.takenByName, since: c.takenAt };
  };
  if (!(cabinet.drawers || []).some((d) => (d.tools || []).some(outOf))) return cabinet;
  return {
    ...cabinet,
    drawers: cabinet.drawers.map((d) => ({
      ...d,
      tools: (d.tools || []).map((t) => {
        const out = outOf(t);
        return out ? { ...t, out } : t;
      }),
    })),
  };
}

export function withCheckouts(layout, buildingId, open) {
  if (!open?.size) return layout;
  return { ...layout, cabinets: (layout.cabinets || []).map((c) => cabinetWithCheckouts(c, buildingId, open)) };
}

// "menos de 1 h" · "5 h" · "2 dias" (a partir de 48 h)
export const durationText = (hours) => (hours < 1 ? "menos de 1 h" : hours < 48 ? `${hours} h` : `${Math.floor(hours / 24)} dias`);

// Lista nova da nuvem + mudanças que chegaram enquanto ela vinha (retirada, devolução, tempo real).
// Devolvida é final: nunca volta a aberta por uma cópia mais velha.
export function mergeRows(list, extra) {
  const byId = new Map(list.map((r) => [r.id, r]));
  for (const r of extra) {
    const had = byId.get(r.id);
    if (!(had?.returned_at && !r.returned_at)) byId.set(r.id, r);
  }
  return [...byId.values()];
}

// Depois de "já retirada" ou "já devolvida": foi a própria pessoa (a resposta se perdeu na rede)?
export function ownConflict(rows, uid, { key = null, id = null }) {
  if (!uid) return false;
  if (key) return rows.some((r) => !r.returned_at && r.taken_by === uid && toolKey(r.building_id, r.cabinet_id, r.tool_id) === key);
  return rows.some((r) => r.id === id && r.returned_at && r.returned_by === uid);
}

// Map chave da ferramenta -> retiradas dela, a mais nova primeiro (histórico do card).
export function historyByTool(rows) {
  const map = new Map();
  for (const c of rows.map(fromRow)) map.set(c.key, [...(map.get(c.key) || []), c]);
  for (const list of map.values()) list.sort((a, b) => String(b.takenAt).localeCompare(String(a.takenAt)));
  return map;
}
