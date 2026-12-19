import { List } from "lucide-react";
import DetailCard from "../ui/hangar/DetailCard.jsx";
import ListCard from "../ui/hangar/ListCard.jsx";
import CabinetCard from "../ui/hangar/CabinetCard.jsx";
import BrocarioCard from "../ui/hangar/BrocarioCard.jsx";
import PescadorCard from "../ui/hangar/PescadorCard.jsx";
import RoomCard from "../ui/hangar/RoomCard.jsx";
import { areaOfItem } from "../domain/hangar/areaMembers.js";
import FodPanel from "../ui/tools/FodPanel.jsx";

// Cards do hangar: o selecionado (detalhe, kanban, gaveteiro) e a lista. No PC ficam flutuando em
// .log-cards (o celular tem tela própria: MobileApp).
// hideList: caixa de ferramentas aberta, ela fica no lugar da lista.
// detail: as props do DetailCard que vêm das ações da tela (onRenameKanban, onRotateKanban, ...).
export default function HangarCards({ layout, selected, viewOnly, selectedSlotId, setSelected, cab, bro, pes, rooms, hideList = false, listOpen, setListOpen, pickFromList, openKanban, detail }) {
  const otherCard = cab.cabinet || bro?.brocario || pes?.pescador || rooms?.room; // o "Como usar" não fica atrás dele
  return (
    <>
      <FodPanel
        layout={layout}
        onPick={({ cabinet, drawer, tool }) => {
          pickFromList(cabinet.id); // a câmera vai até o gaveteiro
          cab.openTool({ cabinetId: cabinet.id, drawerId: drawer.id, toolId: tool.id });
        }}
      />
      <DetailCard layout={layout} selected={selected} viewOnly={viewOnly} selectedSlotId={selectedSlotId} onClose={() => setSelected(null)} onOpenKanban={openKanban} onPickItem={pickFromList} {...detail} showHelp={detail.showHelp && !otherCard} />
      {cab.cabinet && <CabinetCard cab={cab} viewOnly={viewOnly} area={areaOfItem(layout, cab.cabinet.id)} onClose={() => setSelected(null)} />}
      {bro?.brocario && <BrocarioCard key={bro.brocario.id} bro={bro} viewOnly={viewOnly} area={areaOfItem(layout, bro.brocario.id)} onClose={() => setSelected(null)} />}
      {pes?.pescador && <PescadorCard pes={pes} viewOnly={viewOnly} area={areaOfItem(layout, pes.pescador.id)} onClose={() => setSelected(null)} />}
      {rooms?.room && <RoomCard rooms={rooms} viewOnly={viewOnly} hallHeight={layout.hall?.height ?? 8.5} onClose={() => setSelected(null)} />}
      {hideList ? null : listOpen ? (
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
