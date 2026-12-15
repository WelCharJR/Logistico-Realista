import { List } from "lucide-react";
import DetailCard from "../ui/hangar/DetailCard.jsx";
import ListCard from "../ui/hangar/ListCard.jsx";
import TrackCard from "../ui/hangar/TrackCard.jsx";
import CabinetCard from "../ui/hangar/CabinetCard.jsx";
import BrocarioCard from "../ui/hangar/BrocarioCard.jsx";
import PescadorCard from "../ui/hangar/PescadorCard.jsx";
import RoomCard from "../ui/hangar/RoomCard.jsx";
import { areaOfItem } from "../domain/hangar/areaMembers.js";
import FodPanel from "../ui/tools/FodPanel.jsx";

// Conferência FOD: tocar numa ferramenta leva a câmera ao gaveteiro e abre a gaveta dela.
const drawerOf = (cabinet, toolId) => cabinet.drawers.find((d) => d.tools.some((t) => t.id === toolId))?.id;

// Cards do hangar: o selecionado (detalhe, kanban, gaveteiro) e a lista. No PC ficam flutuando em
// .log-cards (o celular tem tela própria: MobileApp).
// detail: as props do DetailCard que vêm das ações da tela (onRenameKanban, onRotateKanban, ...).
export default function HangarCards({ layout, selected, viewOnly, selectedSlotId, setSelected, cab, bro, pes, rooms, listOpen, setListOpen, pickFromList, openKanban, detail }) {
  return (
    <>
      <FodPanel
        layout={layout}
        onPick={(it) => {
          pickFromList(it.cabinet.id);
          cab.open(it.cabinet.id, drawerOf(it.cabinet, it.tool.id), it.tool.id);
        }}
      />
      <DetailCard layout={layout} selected={selected} viewOnly={viewOnly} selectedSlotId={selectedSlotId} onClose={() => setSelected(null)} onOpenKanban={openKanban} onPickItem={pickFromList} {...detail} />
      {cab.cabinet && <CabinetCard cab={cab} viewOnly={viewOnly} area={areaOfItem(layout, cab.cabinet.id)} onClose={() => setSelected(null)} />}
      {bro?.brocario && <BrocarioCard key={bro.brocario.id} bro={bro} viewOnly={viewOnly} area={areaOfItem(layout, bro.brocario.id)} onClose={() => setSelected(null)} />}
      {pes?.pescador && <PescadorCard pes={pes} viewOnly={viewOnly} area={areaOfItem(layout, pes.pescador.id)} onClose={() => setSelected(null)} />}
      {rooms?.room && <RoomCard rooms={rooms} viewOnly={viewOnly} hallHeight={layout.hall?.height ?? 8.5} onClose={() => setSelected(null)} />}
      {layout.kanbans.some((k) => k.id === selected) && <TrackCard layout={layout} selected={selected} selectedSlotId={selectedSlotId} onOpenKanban={openKanban} />}
      {listOpen ? (
        <ListCard layout={layout} selected={selected} onPick={pickFromList} onClose={() => setListOpen(false)} />
      ) : (
        <button className="log-card log-list-pill" onClick={() => setListOpen(true)} title="Abrir a lista de kanbans, áreas e caminhos">
          <List size={16} /> Lista
          <small>
            {layout.kanbans.length} {layout.kanbans.length === 1 ? "kanban" : "kanbans"} · {layout.areas.length} {layout.areas.length === 1 ? "área" : "áreas"}
          </small>
        </button>
      )}
    </>
  );
}
