import { orientedRect } from "../hangar/stationLayout.js";
import { findStation, stationArea } from "../stations/stations.js";
import { boundsOf, roomRect } from "../rooms/roomPlacement.js";
import { BROCARIO_VIEW, placeOf } from "../tools/brocario.js";
import { pescadorHeight } from "../pescador/pescador.js";
import { BOARD_VIEW, isBoard } from "../tools/cabinet.js";

// Vista aproximada de um objeto (celular: "Ir até" e o duplo toque) — a mesma do duplo clique do
// PC: kanban de perto (11 m), gaveteiro e pescador bem de perto (5 m, para gavetas e caixas), quadro de
// ferramentas de frente e mirando no meio dele (é alto: mirar no chão cortava o quadro), estação inteira.
// { x, z, radius, angle, y? } para focusRef, ou null (caminho, desconhecido).
export function focusView(layout, id) {
  const deg = (r) => ((r || 0) * Math.PI) / 180;
  const kanban = layout.kanbans.find((k) => k.id === id);
  if (kanban) return { x: kanban.x, z: kanban.z, radius: 11, angle: deg(kanban.rotation) };
  // brocário: bem de perto, de frente, na altura das etiquetas (em cima do pescador, no tampo dele)
  const bro = (layout.brocarios || []).find((b) => b.id === id);
  if (bro) {
    const p = placeOf(bro, layout);
    const y = (p.on ? pescadorHeight(p.on.boxes?.length || 0) : 0) + BROCARIO_VIEW.y;
    return { x: p.x, z: p.z, radius: BROCARIO_VIEW.radiusFor(bro.cols, bro.rows), angle: deg(p.rotation), y };
  }
  const board = (layout.cabinets || []).find((c) => c.id === id && isBoard(c));
  if (board) {
    const a = deg(board.rotation);
    return { x: board.x + Math.sin(a) * BOARD_VIEW.z, z: board.z + Math.cos(a) * BOARD_VIEW.z, radius: BOARD_VIEW.radius, angle: a, y: BOARD_VIEW.y };
  }
  const cabinet = [...(layout.cabinets || []), ...(layout.pescadores || [])].find((c) => c.id === id);
  if (cabinet) return { x: cabinet.x, z: cabinet.z, radius: 5, angle: deg(cabinet.rotation) };
  // sala: de frente para a fachada (câmera do lado de dentro do hangar), longe o bastante para caber
  const room = (layout.rooms || []).find((r) => r.id === id);
  if (room) {
    const r = roomRect(room, boundsOf(layout));
    return { x: room.x, z: (r.minZ + r.maxZ) / 2, radius: Math.max(14, Math.round(room.length * 1.4 * 10) / 10), angle: room.wall === "back" ? 0 : Math.PI };
  }
  const area = layout.areas.find((a) => a.id === id);
  if (area?.points?.length >= 3) {
    const r = orientedRect(area.points);
    return { x: r.cx, z: r.cz, radius: Math.max(16, r.length * 1.3), angle: 0.63 };
  }
  const hit = findStation(layout, id);
  if (hit) {
    const r = orientedRect(stationArea(hit.area, hit.station).points);
    return { x: hit.station.x, z: hit.station.z, radius: Math.max(16, r.length * 1.3), angle: 0.63 };
  }
  return null;
}
