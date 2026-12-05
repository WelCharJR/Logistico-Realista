import { List } from "lucide-react";
import DetailCard from "../ui/hangar/DetailCard.jsx";
import ListCard from "../ui/hangar/ListCard.jsx";
import TrackCard from "../ui/hangar/TrackCard.jsx";
import CabinetCard from "../ui/hangar/CabinetCard.jsx";
import KpiCards from "../ui/shell/KpiCards.jsx";

// Cards do hangar: o selecionado (detalhe, kanban, gaveteiro) e a lista. No PC ficam flutuando em
// .log-cards; no celular vão para dentro da folha, e sem seleção mostram a lista e os indicadores.
// detail: as props do DetailCard que vêm das ações da tela (onRenameKanban, onRotateKanban, ...).
export default function HangarCards({ layout, selected, viewOnly, selectedSlotId, setSelected, cab, listOpen, setListOpen, pickFromList, openKanban, phone = false, detail }) {
  const nothing = !selected;
  const list = listOpen || (phone && nothing);
  return (
    <>
      <DetailCard layout={layout} selected={selected} viewOnly={viewOnly} selectedSlotId={selectedSlotId} onClose={() => setSelected(null)} onOpenKanban={openKanban} {...detail} />
      {cab.cabinet && <CabinetCard cab={cab} viewOnly={viewOnly} onClose={() => setSelected(null)} />}
      {layout.kanbans.some((k) => k.id === selected) && <TrackCard layout={layout} selected={selected} selectedSlotId={selectedSlotId} onOpenKanban={openKanban} />}
      {phone && nothing && <KpiCards layout={layout} panel />}
      {list ? (
        <ListCard layout={layout} selected={selected} onPick={pickFromList} onClose={phone ? null : () => setListOpen(false)} />
      ) : (
        !phone && (
          <button className="log-card log-list-pill" onClick={() => setListOpen(true)} title="Abrir a lista de kanbans, áreas e caminhos">
            <List size={16} /> Lista
            <small>
              {layout.kanbans.length} {layout.kanbans.length === 1 ? "kanban" : "kanbans"} · {layout.areas.length} {layout.areas.length === 1 ? "área" : "áreas"}
            </small>
          </button>
        )
      )}
    </>
  );
}
