import { widthOf } from "../../domain/tools/brocario.js";
import { HALF, alignTo, collisionAt } from "../../domain/hangar/placement.js";
import { lift } from "../motion/liftMotion.js";
import { boundsOf, pickWall, roomProblem, roomRect, slideRoom } from "../../domain/rooms/roomPlacement.js";
import { fitWalls, placeOnWall } from "../../domain/rooms/block.js";

// Arrastar um objeto do chão do hangar (estante de kanban, gaveteiro ou armário pescador): encaixe no alinhamento
// dos outros, aviso de colisão e, ao soltar, volta ao último lugar livre se não couber.
// O estado fica em controls (dragging = id, dragKind, lastValid, blocked), que o resto da cena lê.
const LIST = { kanban: "kanbans", cabinet: "cabinets", brocario: "brocarios", pescador: "pescadores", room: "rooms" };
const NAMES = { kanban: "em cima do", cabinet: "em cima do", brocario: "em cima do", pescador: "em cima do", room: "dentro da sala", area: "dentro da estação", path: "bloqueando o caminho" };

export function createItemDrag(stage, controls, { layoutRef, setLayout, setNotice }) {
  const { kanbanMeshes, cabinetMeshes, pescadorMeshes, dragFx, lifts, reducedMotion } = stage;
  const meshOf = () => ({ cabinet: cabinetMeshes, brocario: stage.brocarioMeshes, pescador: pescadorMeshes, room: stage.roomMeshes }[controls.dragKind] || kanbanMeshes).get(controls.dragging);
  // Sala: só desliza ao longo da parede (a metade do hangar sob o mouse escolhe a parede).
  const roomAt = (point) => {
    const current = layoutRef.current;
    const room = current.rooms.find((r) => r.id === controls.dragging);
    const b = boundsOf(current);
    const moved = slideRoom(placeOnWall({ ...room, wall: pickWall(point.z) }, current.rooms), point.x, b);
    return { moved, b, problem: roomProblem(moved, current) };
  };
  const placeRoomMesh = (m, room, b) => {
    m.position.set(room.x, 0, room.wall === "back" ? b.minZ : b.maxZ);
    m.rotation.y = room.wall === "back" ? 0 : Math.PI;
  };
  return {
    begin(o) {
      controls.dragging = o.userData.id;
      controls.dragKind = o.userData.kind in LIST ? o.userData.kind : "kanban";
      controls.lastValid = { x: o.position.x, z: o.position.z, wall: o.userData.wall };
      controls.mountOn = o.userData.kind === "brocario" ? o.userData.on || null : null; // em cima de qual pescador
      controls.blocked = null;
      controls.dragMoved = false;
    },
    // point: posição do mouse no chão, já na malha
    move(point) {
      const id = controls.dragging,
        kind = controls.dragKind,
        m = meshOf(),
        current = layoutRef.current;
      if (!m) return;
      controls.dragMoved = true;
      if (kind === "room") {
        const { moved, b, problem } = roomAt(point);
        placeRoomMesh(m, moved, b);
        if (!problem) controls.lastValid = { x: moved.x, z: m.position.z, wall: moved.wall };
        controls.blocked = problem && { kind: problem.kind, id: problem.id || "" };
        const r = roomRect(moved, b);
        dragFx.show({ x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2 }, 0, controls.blocked, [], { halfX: moved.length / 2, halfZ: moved.depth / 2 });
        return;
      }
      const others = [...current.kanbans, ...(current.cabinets || []), ...(current.brocarios || []).filter((b) => !b.on), ...(current.pescadores || [])].filter((k) => k.id !== id); // em cima do pescador não é guia
      const p = alignTo(point, others);
      m.position.x = p.x;
      m.position.z = p.z;
      const rotation = (current[LIST[kind]] || []).find((k) => k.id === id)?.rotation || 0;
      let blocked = collisionAt({ id, x: p.x, z: p.z, rotation }, current, kind);
      // brocário solto em cima de um armário pescador livre: sobe para o tampo dele
      if (kind === "brocario") {
        const pe = blocked?.kind === "pescador" && !(current.brocarios || []).some((b) => b.id !== id && b.on === blocked.id) && pescadorMeshes.get(blocked.id);
        m.position.y = pe ? pe.userData.height || 0 : 0;
        if (pe) {
          m.position.x = pe.position.x;
          m.position.z = pe.position.z;
          m.rotation.y = pe.rotation.y;
          controls.mountOn = blocked.id;
          controls.lastValid = { x: pe.position.x, z: pe.position.z };
          controls.blocked = null;
          dragFx.show({ x: pe.position.x, z: pe.position.z }, (pe.rotation.y * 180) / Math.PI, null, [], HALF.pescador);
          return;
        }
        m.rotation.y = (rotation * Math.PI) / 180;
        if (!blocked) controls.mountOn = null;
      }
      if (!blocked) controls.lastValid = { x: p.x, z: p.z };
      controls.blocked = blocked;
      dragFx.show(p, rotation, blocked, p.guides, kind === "kanban" ? null : kind === "brocario" ? { ...HALF.brocario, halfX: widthOf(m.userData.cols) / 2 } : HALF[kind]);
      // começou a arrastar de verdade: a estante sobe (um clique sozinho não levanta nada)
      if (kind === "kanban" && !reducedMotion && lifts.get(id)?.kind !== "up") lifts.set(id, lift("up", m.position.y, performance.now()));
    },
    drop() {
      const id = controls.dragging,
        kind = controls.dragKind,
        m = meshOf();
      controls.dragging = null;
      controls.dragKind = null;
      dragFx.hide();
      if (!m || !controls.dragMoved) return; // só clicou: nada mudou de lugar
      if (kind === "room") {
        const last = controls.lastValid;
        const blocked = controls.blocked;
        controls.blocked = null;
        controls.lastValid = null;
        if (blocked) setNotice("Não cabe aqui. A sala voltou para o último lugar livre.");
        setLayout((prev) => ({ ...prev, rooms: fitWalls(prev.rooms.map((r) => (r.id === id ? placeOnWall({ ...r, x: last.x, wall: last.wall }, prev.rooms) : r))) }));
        const b = boundsOf(layoutRef.current);
        placeRoomMesh(m, { x: last.x, wall: last.wall }, b);
        return;
      }
      const back = controls.blocked && controls.lastValid;
      const slide = back && kind === "kanban" ? { from: { x: m.position.x, z: m.position.z }, to: { ...controls.lastValid } } : null;
      if (back) {
        setNotice(`Não cabe ali (${NAMES[controls.blocked.kind]} ${controls.blocked.id}). Voltou para o último lugar livre.`);
        m.position.x = controls.lastValid.x;
        m.position.z = controls.lastValid.z;
      }
      if (kind === "kanban" && (lifts.get(id)?.kind === "up" || slide)) lifts.set(id, { ...lift("down", m.position.y, performance.now()), slide });
      const final = { x: m.position.x, z: m.position.z }; // guardado agora: a animação mexe na posição depois
      controls.blocked = null;
      controls.lastValid = null;
      const key = LIST[kind];
      const on = kind === "brocario" ? controls.mountOn : undefined;
      controls.mountOn = null;
      if (on) {
        const pe = (layoutRef.current.pescadores || []).find((p) => p.id === on);
        setLayout((prev) => ({ ...prev, brocarios: prev.brocarios.map((k) => (k.id === id ? { ...k, on, x: final.x, z: final.z, rotation: pe?.rotation || 0 } : k)) }));
        if (!back) setNotice("Em cima do armário " + on + ". Ele acompanha o armário.");
        return;
      }
      setLayout((prev) => ({ ...prev, [key]: (prev[key] || []).map((k) => (k.id === id ? { ...k, x: final.x, z: final.z, ...(kind === "brocario" ? { on: null } : {}) } : k)) }));
      if (!back) setNotice("Posição salva neste navegador.");
    },
  };
}
