import { PLACE, alignTo, collisionAt, corners } from "./placement.js";
import { hallBounds } from "./hallSize.js";
import { CABINET } from "../tools/cabinet.js";
import { removeItem } from "./items.js";

// Mover por toque (celular): escolhe o móvel, toca no chão onde ele está agora e ajusta com
// girar e setas. Tudo puro: o estado é um objeto simples e só "Pronto" (commitMove) muda o layout.
//   state = { phase: "aim" | "adjust", id, kind: "kanban" | "cabinet", origin, pose, problem }
export const MOVE = { step: 0.5 }; // metros por toque na seta

const LIST = { kanban: "kanbans", cabinet: "cabinets" };
const HALF = { kanban: { halfX: PLACE.rackHalfX, halfZ: PLACE.rackHalfZ }, cabinet: { halfX: CABINET.w / 2, halfZ: CABINET.d / 2 } };

export function startMove(layout, id, { isNew = false } = {}) {
  const kind = (layout.kanbans || []).some((k) => k.id === id) ? "kanban" : (layout.cabinets || []).some((c) => c.id === id) ? "cabinet" : null;
  if (!kind) return null;
  const item = layout[LIST[kind]].find((o) => o.id === id);
  // recém-criado: já nasce num lugar (centro da tela) — dá para confirmar ali mesmo se couber
  if (isNew) return withPose({ phase: "aim", id, kind, origin: { x: item.x, z: item.z, rotation: item.rotation || 0 }, pose: null, problem: null, isNew: true }, { x: item.x, z: item.z, rotation: item.rotation || 0 }, layout);
  return { phase: "aim", id, kind, origin: { x: item.x, z: item.z, rotation: item.rotation || 0 }, pose: null, problem: null, ...(isNew ? { isNew: true } : {}) };
}

// O que impede o móvel de ficar ali: parede ({ kind: "wall" }), outro objeto ({ kind, id }) ou nada.
export function placeProblem(item, kind, layout) {
  const b = hallBounds(layout.hall);
  const out = corners({ x: item.x, z: item.z, rotation: item.rotation || 0, ...HALF[kind] }).some((c) => c.x < b.minX || c.x > b.maxX || c.z < b.minZ || c.z > b.maxZ);
  if (out) return { kind: "wall" };
  return collisionAt(item, layout, kind);
}

const withPose = (state, pose, layout) => ({ ...state, phase: "adjust", pose, problem: placeProblem({ id: state.id, ...pose }, state.kind, layout) });
const rotationOf = (state) => state.pose?.rotation ?? state.origin.rotation;

export function placeAt(state, point, layout) {
  const others = [...(layout.kanbans || []), ...(layout.cabinets || [])].filter((o) => o.id !== state.id);
  const p = alignTo(point, others);
  return withPose(state, { x: p.x, z: p.z, rotation: rotationOf(state) }, layout);
}

// Arrastar com o dedo (celular): mesmo posicionamento do toque no chão.
export const dragTo = (state, point, layout) => placeAt(state, point, layout);

// Setas relativas à tela, presas ao eixo do hangar mais parecido. A câmera fica em
// alvo + (sin a, cos a)·r, então "para cima" no chão é (-sin a, -cos a) e "direita" é (cos a, -sin a).
export function nudgeMove(state, dir, cameraAngle, layout) {
  if (state.phase !== "adjust") return state;
  const up = [-Math.sin(cameraAngle), -Math.cos(cameraAngle)],
    right = [Math.cos(cameraAngle), -Math.sin(cameraAngle)];
  const v = { up, down: up.map((n) => -n), right, left: right.map((n) => -n) }[dir];
  const alongX = Math.abs(v[0]) >= Math.abs(v[1]);
  const step = MOVE.step * Math.sign(alongX ? v[0] : v[1]);
  const round = (n) => Math.round(n * 1000) / 1000;
  const pose = { ...state.pose, x: round(state.pose.x + (alongX ? step : 0)), z: round(state.pose.z + (alongX ? 0 : step)) };
  return withPose(state, pose, layout);
}

export function rotateMove(state, layout) {
  const base = state.pose || state.origin;
  return withPose(state, { x: base.x, z: base.z, rotation: (rotationOf(state) + 90) % 360 }, layout);
}

export const canConfirm = (state) => !!state && state.phase === "adjust" && !state.problem;

// Grava a posição nova. Se outro editor apagou o móvel no meio, devolve o mesmo layout.
export function commitMove(layout, state) {
  const key = LIST[state.kind];
  if (!(layout[key] || []).some((o) => o.id === state.id)) return layout;
  const { x, z, rotation } = state.pose;
  return { ...layout, [key]: layout[key].map((o) => (o.id === state.id ? { ...o, x, z, rotation } : o)) };
}

// O layout mudou no meio (outro editor, kanban novo, hangar redimensionado): recalcula o problema
// da pose. null se o móvel não existe mais (alguém apagou).
export function revalidateMove(state, layout) {
  if (!(layout[LIST[state.kind]] || []).some((o) => o.id === state.id)) return null;
  return state.phase === "adjust" ? withPose(state, state.pose, layout) : state;
}

// Cancelar: volta para onde o layout diz agora (outro editor pode ter movido no meio); sem layout
// ou sem o móvel, para a posição de quando começou.
export function cancelMove(state, layout = null) {
  const item = layout && (layout[LIST[state.kind]] || []).find((o) => o.id === state.id);
  const at = item ? { x: item.x, z: item.z, rotation: item.rotation || 0 } : state.origin;
  return { id: state.id, kind: state.kind, ...at };
}

// ✕ num móvel recém-criado pelo "+": ele some do layout. Num móvel que já existia, nada muda.
export const createdCancel = (layout, state) => (state?.isNew ? removeItem(layout, state.id) : layout);
