import { useEffect, useState } from "react";
import { X } from "lucide-react";
import MobileSheet from "../ui/mobile/MobileSheet.jsx";
import DetailCard from "../ui/hangar/DetailCard.jsx";
import TrackCard from "../ui/hangar/TrackCard.jsx";
import CabinetCard from "../ui/hangar/CabinetCard.jsx";
import BrocarioCard from "../ui/hangar/BrocarioCard.jsx";
import PescadorCard from "../ui/hangar/PescadorCard.jsx";
import RoomCard from "../ui/hangar/RoomCard.jsx";
import { peekFor } from "../domain/mobile/peek.js";
import { areaOfItem } from "../domain/hangar/areaMembers.js";

// Folha de conteúdo do celular: abre na metade com o kanban (caixas), o gaveteiro (gavetas) ou os
// ajustes da área/caminho; puxar para baixo fecha. A cena centraliza o objeto acima dela.
// h: useMobileHangar; content: { type, id }; setInset(px): altura por cima da cena.
// onOpen(id): abre outro objeto na folha (a estação a partir da lista da área e vice-versa).
export default function MobileContent({ h, content, onClose, setInset, onRouteToArea, onRemove, onOpen }) {
  const [snap, setSnap] = useState("mid");
  useEffect(() => setSnap("mid"), [content.id, content.type]);
  useEffect(() => () => setInset(0), []); // eslint-disable-line react-hooks/exhaustive-deps
  const { layout, viewOnly, actions, drawing, selectedSlotId } = h;
  const peek = peekFor({ layout, selected: content.id });
  const detail = (
    <DetailCard
      layout={layout}
      selected={content.id}
      viewOnly={viewOnly}
      selectedSlotId={selectedSlotId}
      onClose={onClose}
      onRenameKanban={actions.renameKanban}
      onRotateKanban={actions.rotateKanban}
      onOpenKanban={actions.openKanban}
      onPathWidth={drawing.setPathWidth}
      onUpdateArea={drawing.updateArea}
      onRotateArea={drawing.rotateAreaBy}
      onFitArea={drawing.fitArea}
      onRouteToArea={onRouteToArea}
      timelapse={drawing.timelapse}
      onTimelapse={drawing.startTimelapse}
      onStopTimelapse={drawing.stopTimelapse}
      onPickItem={(id) => {
        onClose(); // fecha a folha da área: o item escolhido fica selecionado, com as bolhas dele
        h.search.pickFromList(id);
      }}
      stations={{ add: drawing.addStation, update: drawing.updateStation, rotate: drawing.rotateStationBy, pick: onOpen }}
      onRemove={() => onRemove(content.id)}
    />
  );
  return (
    <MobileSheet
      snap={snap}
      onSnap={(s) => (s === "closed" ? onClose() : setSnap(s))}
      onHeight={setInset}
      peek={
        <div className="log-sheet-peek">
          <div>
            <b>{peek.title}</b>
            <small>{peek.subtitle}</small>
          </div>
          <button className="log-close" onClick={onClose} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>
      }
    >
      {content.type === "kanban" && (
        <>
          {detail}
          <TrackCard layout={layout} selected={content.id} selectedSlotId={selectedSlotId} onOpenKanban={actions.openKanban} />
        </>
      )}
      {content.type === "cabinet" && h.cab.cabinet && <CabinetCard cab={h.cab} viewOnly={viewOnly} area={areaOfItem(layout, h.cab.cabinet.id)} onClose={onClose} />}
      {content.type === "brocario" && h.bro.brocario && <BrocarioCard key={h.bro.brocario.id} bro={h.bro} viewOnly={viewOnly} area={areaOfItem(layout, h.bro.brocario.id)} onClose={onClose} />}
      {content.type === "pescador" && h.pes.pescador && <PescadorCard pes={h.pes} viewOnly={viewOnly} area={areaOfItem(layout, h.pes.pescador.id)} onClose={onClose} />}
      {content.type === "room" && h.rooms.room && <RoomCard rooms={h.rooms} viewOnly={viewOnly} hallHeight={layout.hall?.height ?? 8.5} onClose={onClose} />}
      {content.type === "edit" && detail}
    </MobileSheet>
  );
}
