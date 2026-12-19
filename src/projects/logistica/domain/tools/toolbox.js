// Caixa de ferramentas: várias ferramentas retiradas (ou devolvidas) de uma vez. Dois estados:
//   separada — está na caixa, só neste aparelho, ainda sem registro (não reserva nada);
//   comigo — retirada aberta no meu nome neste hangar (sempre lida das retiradas, nunca copiada).
// Na devolução, a comigo vira "marcada" (a pessoa tocou: está na mão) e "devolvendo" (indo para a
// gaveta; segue no nome dela até o servidor registrar).
// Sem React e sem Three.js, para testar no Node.
import { areaOfItem } from "../hangar/areaMembers.js";
import { BADGES } from "./badges.js";
import { takeProblem, toolKey } from "./checkouts.js";
import { freeSpot } from "./drawerLayout.js";
import { toolSize } from "./toolTypes.js";

export const BOX = { w: 0.6, d: 0.36, h: 0.08 }; // medida de dentro de uma bandeja (m)

export const BOX_DRAWERS = 5; // gavetas da caixa; se as ferramentas pedem mais, ela ganha outra
export const LID = -2; // o compartimento debaixo da tampa, no lugar do número da gaveta (-1: nenhuma aberta)

// ref = { cabinetId, toolId }; draft = lista de refs na ordem em que foram tocadas
export const refKey = (ref) => `${ref.cabinetId}|${ref.toolId}`;

export const toggleDraft = (draft, ref) => {
  const key = refKey(ref);
  return draft.some((r) => refKey(r) === key) ? draft.filter((r) => refKey(r) !== key) : [...draft, { cabinetId: ref.cabinetId, toolId: ref.toolId }];
};

export function findTool(layout, ref) {
  const cabinet = (layout?.cabinets || []).find((c) => c.id === ref.cabinetId);
  return (cabinet?.drawers || []).flatMap((d) => d.tools || []).find((t) => t.id === ref.toolId) || null;
}

export const toolLabel = (tool) => [tool?.code, tool?.name].filter(Boolean).join(" ") || tool?.id || "";

const sameName = (a, b) => Boolean(a?.trim()) && a.trim().toLocaleLowerCase("pt-BR") === b?.trim().toLocaleLowerCase("pt-BR");

// me = { uid, who }: a conta (nuvem) ou o nome digitado (app local, uid "local")
export const isMine = (c, me) => (me?.uid === "local" ? c.legacy && sameName(c.takenByName, me.who) : !c.legacy && !!me?.uid && c.takenBy === me.uid);

// Separadas que não podem mais ser levadas saem, com o motivo; a que virou minha sai sem aviso.
// loaded: a fábrica da nuvem já chegou (antes disso a planta na tela pode ser outra: desconhecida fica).
export function pruneDraft(draft, { layout, buildingId, open, me, now = Date.now(), loaded = true }) {
  const dropped = [];
  const kept = draft.filter((ref) => {
    const tool = findTool(layout, ref);
    if (!tool && !loaded) return true;
    if (!tool) return dropped.push({ ref, text: `A ferramenta ${ref.toolId} não existe mais no ${ref.cabinetId}.` }), false;
    const key = toolKey(buildingId, ref.cabinetId, ref.toolId);
    const c = open.get(key);
    if (c) return isMine(c, me) || dropped.push({ ref, text: `${c.takenByName || "Outra pessoa"} acabou de retirar ${toolLabel(tool)}.` }), false;
    const problem = takeProblem(tool, open, key, now);
    if (problem) return dropped.push({ ref, text: `${toolLabel(tool)}: ${problem}` }), false;
    return true;
  });
  return { draft: kept.length === draft.length ? draft : kept, dropped };
}

// O que a caixa mostra: as minhas (a mais antiga antes) e depois as separadas, na ordem do toque.
const NONE = new Set();
export function boxItems({ layout, open, me, draft, checked = NONE, returning = NONE }) {
  const mine = [...open.values()].filter((c) => isMine(c, me)).sort((a, b) => String(a.takenAt).localeCompare(String(b.takenAt)));
  const items = mine.map((c) => {
    const ref = { cabinetId: c.cabinetId, toolId: c.toolId };
    const key = refKey(ref);
    // apagada do layout com a retirada aberta: aparece como caixa genérica, com o nome guardado
    const tool = findTool(layout, ref) || { id: c.toolId, type: null, code: c.toolLabel, name: "" };
    return { key, ref, tool, state: returning.has(key) ? "devolvendo" : checked.has(key) ? "marcada" : "comigo", checkout: c };
  });
  const have = new Set(items.map((i) => i.key));
  for (const ref of draft) {
    const tool = findTool(layout, ref);
    if (tool && !have.has(refKey(ref))) items.push({ key: refKey(ref), ref, tool, state: "separada", checkout: null });
  }
  return items;
}

const EDGE = 0.012; // espuma entre a ferramenta e a borda da caixa (m)
// Lugar de cada ferramenta na espuma: quem já tinha lugar fica onde está; a nova vai para o primeiro
// espaço livre da bandeja aberta (first) ou, sem espaço nela, da primeira que tiver um: as gavetas, a
// tampa e, com tudo cheio, outra gaveta.
export function packTrays(items, kept = new Map(), first = 0) {
  const spots = new Map();
  const drawers = Array.from({ length: BOX_DRAWERS + items.length }, (_, i) => i);
  const order = [...new Set([...(first === LID || first >= 0 ? [first] : []), ...drawers.slice(0, BOX_DRAWERS), LID, ...drawers])];
  for (const { key, tool } of items) {
    const had = kept.get(key);
    const { w, d, h } = toolSize(tool);
    if (had && had.w === w && had.d === d && had.h === h) spots.set(key, had);
  }
  for (const { key, tool } of items) {
    if (spots.has(key)) continue;
    const { w, d, h } = toolSize(tool);
    for (const tray of order) {
      const placed = [...spots.values()].filter((s) => s.tray === tray);
      const s = freeSpot(BOX, { w, d, h }, placed, EDGE);
      if (s) {
        spots.set(key, { tray, x: s.x, z: s.z, w, d, h });
        break;
      }
      if (!placed.length) break; // nem na bandeja vazia: maior que a caixa (tipo futuro)
    }
  }
  return spots;
}

// Bandeja para mostrar: a da ferramenta pedida (key); senão a atual, se tem alguma; senão a primeira com ferramenta.
export function trayToShow(spots, tray, key = null) {
  if (spots.has(key)) return spots.get(key).tray;
  const used = [...spots.values()].map((s) => s.tray);
  const drawers = used.filter((t) => t >= 0);
  return used.includes(tray) ? tray : drawers.length ? Math.min(...drawers) : used.length ? LID : 0;
}

export const suggestedArea = (layout, draft) => (draft.length ? areaOfItem(layout, draft[0].cabinetId) || null : null);

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Por que não dá para levar agora (null: dá).
export const blockedReason = ({ waiting, needName }) => (waiting ? "Aguardando a lista de retiradas (sem conexão?)." : needName ? "Diga na caixa quem está pegando." : null);

// Resumo para a barra e o botão. mode: "pegar" | "devolver"; waiting: sem a lista de retiradas;
// badges: a conta das chapinhas (badgeUse); busy: gravando; needName: app local sem "Quem está pegando?".
export function boxSummary({ items, mode, waiting = false, busy = false, needName = false, badges = null }) {
  const count = (state) => items.filter((i) => i.state === state).length;
  const drafts = count("separada");
  const checked = count("marcada");
  const going = count("devolvendo");
  const mine = items.length - drafts;
  const ready = !waiting && !busy;
  const name = needName && mode === "pegar" && drafts > 0; // o nome só faz falta para levar
  return {
    drafts,
    mine,
    checked,
    badges: badges && `${badges.used} de ${BADGES} chapinhas` + (badges.over ? (badges.over === 1 ? " · falta 1" : ` · faltam ${badges.over}`) : ""),
    status: going ? `Registrando ${plural(going, "devolução", "devoluções")}…` : null,
    tone: drafts ? "aviso" : "calmo",
    text: drafts ? plural(drafts, "ainda não registrada", "ainda não registradas") : mine ? `${mine} com você` : waiting ? "Caixa" : "Vazia", // sem a lista não se sabe o que está com a pessoa
    reason: blockedReason({ waiting, needName: name }),
    // nada marcado ainda: a barra diz como escolher (o botão fica esperando)
    hint: mode !== "devolver" || checked || mine === going ? null : mine - going === 1 ? "Toque na ferramenta, dentro da caixa, para devolver." : "Toque, dentro da caixa, em cada ferramenta que vai devolver.",
    primary: mode === "devolver" ? { label: checked ? `Devolver ${checked} de ${mine - going}` : "Devolver", enabled: ready && checked > 0 } : { label: drafts ? `Levar ${drafts}` : "Levar", enabled: ready && drafts > 0 && !needName },
  };
}
