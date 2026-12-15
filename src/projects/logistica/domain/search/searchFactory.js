import { bitLabel, mm } from "../tools/brocario.js";
import { BIT_TYPES, typeOf } from "../tools/bitTypes.js";
import { TOOL_TYPES } from "../tools/toolTypes.js";
import { isSetCase, stampWords } from "../tools/rivetSets.js";
import { bitQuery } from "./bitQuery.js";
// Busca de material na fábrica inteira: as mesmas regras da busca do hangar (código ou descrição,
// sem diferenciar maiúsculas; com um código escolhido, só ele), aplicadas a cada prédio.

import { isHangar } from "../factory/buildingTypes.js";
import { ROOM_TYPES } from "../rooms/room.js";
import { areaNamesOf } from "../hangar/areaMembers.js";

// Nome da área onde o item está naquele hangar ("" fora de área).
const areaNameIn = (b, id) => areaNamesOf(b.content).get(id) || "";

// Caixas de uma lista de kanbans que batem com a busca: [{ kanban, slot }] na ordem das estantes.
export function matchSlots(kanbans, query, exactCode = null) {
  const term = String(query || "").trim().toLocaleLowerCase();
  if (!term) return [];
  const exact = exactCode ? exactCode.toUpperCase() : null;
  return kanbans.flatMap((k) =>
    (k.slots || [])
      .filter((s) => s.code && (exact ? s.code.toUpperCase() === exact : (s.code + " " + (s.name || "")).toLocaleLowerCase().includes(term)))
      .map((s) => ({ kanban: k, slot: s })),
  );
}

// Ordem dos prédios: firstId (o hangar onde você está) primeiro, depois pelo código.
const byHangar = (firstId) => (a, b) => (b.id === firstId) - (a.id === firstId) || a.id.localeCompare(b.id);

// [{ buildingId, buildingName, kanban, slot }]: por hangar e, dentro dele, como a busca do hangar.
export function factoryMatches(factory, query, { exactCode = null, firstId = null } = {}) {
  return [...(factory?.buildings || [])]
    .sort(byHangar(firstId))
    .flatMap((b) => matchSlots(b.content?.kanbans || [], query, exactCode).map((r) => ({ buildingId: b.id, buildingName: b.name || "", areaName: areaNameIn(b, r.kanban.id), ...r })));
}

// Ferramentas de uma lista de gaveteiros que batem com a busca: [{ cabinet, drawer, tool }].
export function matchTools(cabinets, query, exactCode = null) {
  const term = String(query || "").trim().toLocaleLowerCase();
  if (!term) return [];
  const exact = exactCode ? exactCode.toUpperCase() : null;
  return (cabinets || []).flatMap((cabinet) =>
    (cabinet.drawers || []).flatMap((drawer) =>
      (drawer.tools || [])
        .filter((tool) => tool.code && (exact ? tool.code.toUpperCase() === exact : [tool.code, tool.name, TOOL_TYPES[tool.type]?.label, isSetCase(tool.type) ? stampWords(tool) : ""].join(" ").toLocaleLowerCase().includes(term)))
        .map((tool) => ({ cabinet, drawer, tool })),
    ),
  );
}

// Brocas dos brocários pela medida, pelo fio (#30, #F), pelo tipo (alargador, escareador…) ou as
// que estão faltando / quebradas: regras em bitQuery.js. Mesmo formato de matchTools, com
// tool.bit = true (cabinet = o brocário, drawer.id = furo).
// Fio (#30 = 3,264 mm): vale a medida em centésimos (3,26) e, nas brocas de fio (helicoidais e
// escareador), a arredondada em décimos (3,3), como muita etiqueta antiga foi gravada. Broca de
// centro e alargador são métricos (2,5 e 3,3 são medidas deles). Medida digitada: ±0,05 mm.
const METRIC = new Set(["center", "reamer"]);
const tenths = (v) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-9;
function sameSize(bit, d, wire) {
  if (!wire) return Math.abs(bit.d - d) < 0.05;
  if (Math.abs(bit.d - d) < 0.006) return true;
  return !METRIC.has(BIT_TYPES[typeOf(bit.t)].kind) && tenths(bit.d) && Math.abs(bit.d - Math.round(d * 10) / 10) < 1e-9;
}

export function matchBits(brocarios, query) {
  const want = bitQuery(query);
  if (!want) return [];
  const { types, d, wire, state } = want;
  return (brocarios || []).flatMap((b) =>
    (b.bits || [])
      .filter((bit) => bit.d && (!types || types.has(typeOf(bit.t))) && (d == null || sameSize(bit, d, wire)) && (!state || bit.s === state))
      .map((bit) => ({ cabinet: b, drawer: { id: bit.id }, tool: { id: bit.id, bit: true, s: bit.s, code: "Ø" + mm(bit.d), name: BIT_TYPES[typeOf(bit.t)].label + " " + bitLabel(bit.d, bit.l) + " mm", out: null } })),
  );
}

// Ferramentas da fábrica inteira, pela mesma ordem de hangares de factoryMatches.
export function factoryToolMatches(factory, query, { exactCode = null, firstId = null } = {}) {
  return [...(factory?.buildings || [])]
    .sort(byHangar(firstId))
    .flatMap((building) =>
      [...matchTools(building.content?.cabinets || [], query, exactCode), ...(exactCode ? [] : matchBits(building.content?.brocarios, query))]
        .map((match) => ({ buildingId: building.id, buildingName: building.name || "", areaName: areaNameIn(building, match.cabinet.id), ...match })),
    );
}

// Caixinhas dos armários pescador que batem com a busca: [{ pescador, box, cell }]. Mesmas regras
// dos kanbans, mas a caixinha só com nome (sem código) entra na busca por texto: há material que só
// existe no pescador, às vezes sem código na tampa.
export function matchPescador(pescadores, query, exactCode = null) {
  const term = String(query || "").trim().toLocaleLowerCase();
  if (!term) return [];
  const exact = exactCode ? exactCode.toUpperCase() : null;
  const hit = (c) => (exact ? !!c.code && c.code.toUpperCase() === exact : (c.name || c.code) && ((c.code || "") + " " + (c.name || "")).toLocaleLowerCase().includes(term));
  return (pescadores || []).flatMap((pescador) => (pescador.boxes || []).flatMap((box) => (box.cells || []).filter(hit).map((cell) => ({ pescador, box, cell }))));
}

// Caixinhas da fábrica inteira, pela mesma ordem de hangares de factoryMatches.
export function factoryPescadorMatches(factory, query, { exactCode = null, firstId = null } = {}) {
  return [...(factory?.buildings || [])]
    .sort(byHangar(firstId))
    .flatMap((b) => matchPescador(b.content?.pescadores || [], query, exactCode).map((r) => ({ buildingId: b.id, buildingName: b.name || "", areaName: areaNameIn(b, r.pescador.id), ...r })));
}

// Salas (copa, supervisores…) pelo nome ou pelo tipo, sem acento nem maiúsculas. Busca de código
// exato (um material escolhido) não traz salas.
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
export function factoryRoomMatches(factory, query, { exactCode = null, firstId = null } = {}) {
  const term = fold(query).trim();
  if (!term || exactCode) return [];
  return [...(factory?.buildings || [])]
    .sort(byHangar(firstId))
    .flatMap((b) => (b.content?.rooms || []).filter((r) => fold(r.name + " " + (ROOM_TYPES[r.type]?.label || "")).includes(term)).map((room) => ({ buildingId: b.id, buildingName: b.name || "", room })));
}

// Resultado plano (sem os objetos da fábrica): materiais, ferramentas e caixinhas do pescador.
export function searchFactory(factory, query, options) {
  const materials = factoryMatches(factory, query, options).map(({ buildingId, buildingName, kanban, slot }) => ({
    kind: "material",
    buildingId,
    buildingName,
    kanbanId: kanban.id,
    slotId: slot.id,
    code: slot.code,
    name: slot.name || "",
    qty: slot.qty,
    unit: slot.unit || "un",
  }));
  const tools = factoryToolMatches(factory, query, options).map(({ buildingId, buildingName, cabinet, drawer, tool }) => ({
    kind: "ferramenta",
    buildingId,
    buildingName,
    cabinetId: cabinet.id,
    drawerId: drawer.id,
    toolId: tool.id,
    code: tool.code,
    name: tool.name || "",
    type: tool.type,
  }));
  const cells = factoryPescadorMatches(factory, query, options).map(({ buildingId, buildingName, pescador, box, cell }) => ({
    kind: "pescador",
    buildingId,
    buildingName,
    pescadorId: pescador.id,
    boxId: box.id,
    cellId: cell.id,
    code: cell.code,
    name: cell.name || "",
  }));
  const rooms = factoryRoomMatches(factory, query, options).map(({ buildingId, buildingName, room }) => ({ kind: "sala", buildingId, buildingName, roomId: room.id, name: room.name, type: room.type }));
  return [...materials, ...tools, ...cells, ...rooms];
}

// Código pedido em ?hangar= (como escrito, em maiúsculas) ou "" sem o parâmetro.
export function hangarParam(search) {
  return (new URLSearchParams(search || "").get("hangar") || "").trim().toUpperCase();
}

// A busca da URL sem ?hangar= (os outros parâmetros, como ?data=, ficam): "" se não sobrar nenhum.
export function withoutHangarParam(search) {
  const params = new URLSearchParams(search || "");
  params.delete("hangar");
  const rest = params.toString();
  return rest ? "?" + rest : "";
}

// ?hangar=h-02 → "H-02" se o hangar existir; senão null (um prédio que não é hangar não abre).
export function parseHangarParam(search, factory) {
  const code = hangarParam(search);
  return (code && factory?.buildings?.find((b) => isHangar(b) && b.id.toUpperCase() === code)?.id) || null;
}

// Até `max` resultados para a lista, sem esconder hangares: primeiro o melhor de cada hangar, depois
// o resto na ordem original (o hangar atual, que vem primeiro, completa a lista). Mantém a ordem.
export function spreadByHangar(groups, max = 10) {
  if (groups.length <= max) return groups;
  const chosen = new Set();
  const seen = new Set();
  groups.forEach((g, i) => {
    if (chosen.size < max && !seen.has(g.buildingId)) (seen.add(g.buildingId), chosen.add(i));
  });
  for (let i = 0; i < groups.length && chosen.size < max; i++) chosen.add(i);
  return groups.filter((_, i) => chosen.has(i));
}
