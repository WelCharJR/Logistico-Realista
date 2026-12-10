import { orientedRect } from "../hangar/stationLayout.js";
import { boundsOf, roomRect } from "../rooms/roomPlacement.js";

// Vista aproximada de um objeto (celular: "Ir até" e o duplo toque) — a mesma do duplo clique do
// PC: kanban de perto (11 m), gaveteiro e pescador bem de perto (5 m, para gavetas e caixas), estação inteira.
// { x, z, radius, angle } para focusRef, ou null (caminho, desconhecido).
export function focusView(layout, id) {
  const deg = (r) => ((r || 0) * Math.PI) / 180;
  const kanban = layout.kanbans.find((k) => k.id === id);
  if (kanban) return { x: kanban.x, z: kanban.z, radius: 11, angle: deg(kanban.rotation) };
  const cabinet = [...(layout.cabinets || []), ...(layout.brocarios || []), ...(layout.pescadores || [])].find((c) => c.id === id);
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
  return null;
}
