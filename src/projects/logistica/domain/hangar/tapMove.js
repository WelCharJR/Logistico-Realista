import { placeOf, sizeOf } from "../tools/brocario.js";
import { alignTo, collisionAt, corners, halfOf } from "./placement.js";
import { hallBounds } from "./hallSize.js";
import { removeItem } from "./items.js";
import { clampCenter, orientedRect } from "./stationLayout.js";
import { findStation, stationArea } from "../stations/stations.js";
import { stationObstacle } from "./stationLayout.js";
import { moveAreaBy, poseStation, stationProblem } from "../stations/stationEdits.js";
import { boundsOf, pickWall, roomProblem, roomRect, slideRoom } from "../rooms/roomPlacement.js";
import { fitWalls, placeOnWall } from "../rooms/block.js";

// Mover por toque (celular): escolhe o móvel, toca no chão onde ele está agora e ajusta com
// girar e setas. Tudo puro: o estado é um objeto simples e só "Pronto" (commitMove) muda o layout.
//   state = { phase: "aim" | "adjust", id, kind: "kanban" | "cabinet" | "pescador" | "area" | "station", origin, pose, problem }
// Estação: anda e gira (15°) dentro da área dela; área: leva as estações junto.

const LIST = { kanban: "kanbans", cabinet: "cabinets", brocario: "brocarios", pescador: "pescadores", room: "rooms", area: "areas" };

// Pose de um objeto do layout: kanban/gaveteiro pela posição; área pelo centro (não gira aqui).
function poseOf(item, kind, layout) {
  if (kind === "room") {
    const r = roomRect(item, boundsOf(layout));
    return { x: item.x, z: (r.minZ + r.maxZ) / 2, rotation: 0, wall: item.wall };
  }
  if (kind === "brocario") {
    const p = placeOf(item, layout); // em cima do pescador: parte de onde o armário está
    return { x: p.x, z: p.z, rotation: p.rotation };
  }
  if (kind === "station") return { x: item.x, z: item.z, rotation: item.rotation || 0 };
  if (kind !== "area") return { x: item.x, z: item.z, rotation: item.rotation || 0 };
  const r = orientedRect(item.points);
  return { x: r.cx, z: r.cz, rotation: 0 };
}
const kindIn = (layout, id) => Object.keys(LIST).find((k) => (layout[LIST[k]] || []).some((o) => o.id === id)) || (findStation(layout, id) ? "station" : null);
const itemOf = (layout, kind, id) => (kind === "station" ? findStation(layout, id)?.station : (layout[LIST[kind]] || []).find((o) => o.id === id)) || null;

export function startMove(layout, id, { isNew = false } = {}) {
  const kind = kindIn(layout, id);
  if (!kind || (kind === "area" && !((layout.areas.find((a) => a.id === id).points || []).length >= 3))) return null;
  const origin = poseOf(itemOf(layout, kind, id), kind, layout);
  if (kind === "station") {
    // pegada da estação para a prévia (verde/vermelha)
    const hit = findStation(layout, id);
    const ob = stationObstacle(stationArea(hit.area, hit.station));
    const footprint = ob && { halfX: ob.halfX + 0.3, halfZ: ob.halfZ + 0.3, turn: ob.rotation - origin.rotation };
    return { phase: "aim", id, kind, origin, pose: null, problem: null, footprint };
  }
  // recém-criado: já nasce num lugar (centro da tela) — dá para confirmar ali mesmo se couber
  if (isNew) return withPose({ phase: "aim", id, kind, origin, pose: null, problem: null, isNew: true }, { ...origin }, layout);
  return { phase: "aim", id, kind, origin, pose: null, problem: null };
}

// O que impede o móvel de ficar ali: parede ({ kind: "wall" }), outro objeto ({ kind, id }) ou nada.
export function placeProblem(item, kind, layout) {
  if (kind === "room") {
    const room = layout.rooms.find((r) => r.id === item.id);
    return room ? roomProblem(placeOnWall({ ...room, x: item.x, wall: item.wall }, layout.rooms), layout) : null;
  }
  if (kind === "station") {
    const hit = findStation(layout, item.id);
    return hit ? stationProblem(layout, hit.area.id, { ...hit.station, x: item.x, z: item.z, rotation: item.rotation }) : null;
  }
  const b = hallBounds(layout.hall);
  if (kind === "area") {
    // a área inteira tem de caber no hangar (como no arrasto do PC, que a mantém dentro)
    const area = layout.areas.find((a) => a.id === item.id);
    if (!area) return null;
    const r = orientedRect(area.points);
    const c = clampCenter(item.x, item.z, r.length, r.width, r.angle, b);
    if (Math.abs(c.x - item.x) > 1e-6 || Math.abs(c.z - item.z) > 1e-6) return { kind: "wall" };
    return moveAreaBy(layout, item.id, item.x - r.cx, item.z - r.cz).problem || null; // as estações não podem cair em cima de nada
  }
  const out = corners({ x: item.x, z: item.z, rotation: item.rotation || 0, ...(kind === "brocario" ? sizeOf(layout.brocarios?.find((o) => o.id === item.id)) : halfOf(kind, layout.cabinets?.find((o) => o.id === item.id))) }).some((c) => c.x < b.minX || c.x > b.maxX || c.z < b.minZ || c.z > b.maxZ);
  if (out) return { kind: "wall" };
  return collisionAt(item, layout, kind);
}

const withPose = (state, pose, layout) => ({ ...state, phase: "adjust", pose, problem: placeProblem({ id: state.id, ...pose }, state.kind, layout) });
const rotationOf = (state) => state.pose?.rotation ?? state.origin.rotation;

export function placeAt(state, point, layout) {
  if (state.kind === "room") {
    const room = layout.rooms.find((r) => r.id === state.id);
    const moved = slideRoom(placeOnWall({ ...room, wall: pickWall(point.z) }, layout.rooms), point.x, boundsOf(layout));
    return withPose(state, poseOf(moved, "room", layout), layout);
  }
  if (state.kind === "area") return withPose(state, { x: Math.round(point.x * 2) / 2, z: Math.round(point.z * 2) / 2, rotation: 0 }, layout);
  if (state.kind === "station") return withPose(state, { x: Math.round(point.x * 2) / 2, z: Math.round(point.z * 2) / 2, rotation: rotationOf(state) }, layout);
  const others = [...(layout.kanbans || []), ...(layout.cabinets || []), ...(layout.brocarios || []).filter((b) => !b.on), ...(layout.pescadores || [])].filter((o) => o.id !== state.id); // em cima do pescador não é guia no chão
  const p = alignTo(point, others);
  return withPose(state, { x: p.x, z: p.z, rotation: rotationOf(state) }, layout);
}

// Arrastar com o dedo (celular): mesmo posicionamento do toque no chão.
export const dragTo = (state, point, layout) => placeAt(state, point, layout);

export function rotateMove(state, layout) {
  if (state.kind === "area" || state.kind === "room") return state; // área gira pelo "Editar"; sala não gira
  const base = state.pose || state.origin;
  const step = state.kind === "station" ? 15 : 90;
  return withPose(state, { x: base.x, z: base.z, rotation: (rotationOf(state) + step) % 360 }, layout);
}

export const canConfirm = (state) => !!state && state.phase === "adjust" && !state.problem;

// Grava a posição nova. Se outro editor apagou o móvel no meio, devolve o mesmo layout.
export function commitMove(layout, state) {
  const key = LIST[state.kind];
  if (!itemOf(layout, state.kind, state.id)) return layout;
  const { x, z, rotation } = state.pose;
  if (state.kind === "station") return poseStation(layout, state.id, { x, z, rotation }).layout || layout;
  if (state.kind === "room") return { ...layout, rooms: fitWalls(layout.rooms.map((r) => (r.id === state.id ? placeOnWall({ ...r, x, wall: state.pose.wall }, layout.rooms) : r))) };
  if (state.kind === "area") return moveAreaBy(layout, state.id, x - state.origin.x, z - state.origin.z).layout || layout;
  const floor = state.kind === "brocario" ? { on: null } : {}; // o brocário movido no celular fica no chão
  return { ...layout, [key]: layout[key].map((o) => (o.id === state.id ? { ...o, x, z, rotation, ...floor } : o)) };
}

// O layout mudou no meio (outro editor, kanban novo, hangar redimensionado): recalcula o problema
// da pose. null se o móvel não existe mais (alguém apagou).
export function revalidateMove(state, layout) {
  if (!itemOf(layout, state.kind, state.id)) return null;
  return state.phase === "adjust" ? withPose(state, state.pose, layout) : state;
}

// Cancelar: volta para onde o layout diz agora (outro editor pode ter movido no meio); sem layout
// ou sem o móvel, para a posição de quando começou.
export function cancelMove(state, layout = null) {
  const item = layout && itemOf(layout, state.kind, state.id);
  const at = item ? poseOf(item, state.kind, layout) : state.origin;
  return { id: state.id, kind: state.kind, ...at };
}

// ✕ num móvel recém-criado pelo "+": ele some do layout. Num móvel que já existia, nada muda.
export const createdCancel = (layout, state) => (state?.isNew ? removeItem(layout, state.id, { force: true }) : layout);
