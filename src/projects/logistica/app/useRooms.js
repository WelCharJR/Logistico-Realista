import { addRoomAt, removeItem } from "../domain/hangar/items.js";
import { newRoom } from "../domain/rooms/room.js";
import { updateRoom } from "../domain/rooms/roomEdits.js";
import { findRoomSpot, pickWall, roomWarnings } from "../domain/rooms/roomPlacement.js";
import { roomCardModel } from "../domain/rooms/roomCardModel.js";
import { placeOnWall } from "../domain/rooms/block.js";

// Sala selecionada e as edições dela (cartão do PC e folha do celular). add(type, near): cria no
// lugar livre mais perto de near ({ x, z } — o centro da vista), na parede mais perto; sem lugar,
// avisa "Não cabe aqui". Devolve { id, layout } da sala criada (ou null).
export function useRooms({ layout, setLayout, viewOnly, selected, setSelected, setNotice }) {
  const room = (layout.rooms || []).find((r) => r.id === selected) || null;
  const add = (type = "generica", near = { x: 0, z: -1 }) => {
    if (viewOnly) return null;
    const wall = pickWall(near.z);
    const draft = { ...newRoom(type, wall, near.x, "SL-NEW"), id: "SL-NEW" };
    let x = findRoomSpot(layout, placeOnWall(draft, layout.rooms || [])); // com a profundidade do bloco de lá
    let at = wall;
    if (x === null) {
      at = wall === "back" ? "front" : "back";
      x = findRoomSpot(layout, placeOnWall({ ...draft, wall: at }, layout.rooms || []));
    }
    if (x === null) {
      setNotice(`Não cabe aqui: não há trecho de parede livre para esta ${type === "entrada" ? "entrada" : "sala"}.`);
      return null;
    }
    const r = addRoomAt(layout, { type, wall: at, x });
    setLayout(() => r.layout);
    setSelected(r.id);
    setNotice(`${type === "entrada" ? "Entrada adicionada" : "Sala adicionada"}. Arraste-a ao longo da parede para mudar de lugar.`);
    return r;
  };
  const update = (patch) => {
    if (viewOnly || !room) return;
    const r = updateRoom(layout, room.id, patch);
    if (r.error) return setNotice(r.error);
    setLayout(() => r.layout);
  };
  const remove = () => {
    if (viewOnly || !room) return;
    const model = roomCardModel(room, layout);
    if (!model.canRemove) return setNotice(model.removeHint);
    setSelected(null);
    setLayout((l) => removeItem(l, room.id));
  };
  return { room, add, update, remove, warnings: room ? roomWarnings(room, layout) : [], model: room ? roomCardModel(room, layout) : null };
}
