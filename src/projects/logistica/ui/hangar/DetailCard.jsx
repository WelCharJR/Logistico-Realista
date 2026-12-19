import { Trash2, X } from "lucide-react";
import { pathTypes } from "../../domain/constants.js";
import AreaCard from "./AreaCard.jsx";
import StationCard from "./StationCard.jsx";
import { findStation, stationArea } from "../../domain/stations/stations.js";
import { stationProblem } from "../../domain/stations/stationEdits.js";
import KanbanCard from "./KanbanCard.jsx";
import HelpCard from "./HelpCard.jsx";
import { areaOfItem, itemsInArea } from "../../domain/hangar/areaMembers.js";
import HoldButton from "../common/HoldButton.jsx";

// Card de detalhes (canto superior direito): kanban, caminho ou área selecionada.
// Sem seleção, mostra o "Como usar" (HelpCard) se estiver ligado.
export default function DetailCard({
  layout,
  selected,
  viewOnly,
  selectedSlotId,
  onClose,
  onRenameKanban,
  onRotateKanban,
  onOpenKanban,
  onPathWidth,
  onUpdateArea = () => {},
  onRotateArea = () => {},
  onFitArea = () => {},
  onRouteToArea = () => {},
  timelapse = null,
  onTimelapse = () => {},
  onStopTimelapse = () => {},
  onPickItem = () => {},
  // estações: { add(areaId, type, aircraft), update(id, patch), rotate(id, graus), pick(id) }
  stations = { add: () => {}, update: () => {}, rotate: () => {}, pick: () => {} },
  onRemove,
  showHelp = false,
  onCloseHelp = () => {},
}) {
  const kanban = layout.kanbans.find((k) => k.id === selected);
  const path = layout.paths.find((p) => p.id === selected);
  const area = layout.areas.find((a) => a.id === selected);
  const hit = !area && findStation(layout, selected);

  if (hit) {
    return (
      <StationCard
        station={stationArea(hit.area, hit.station)}
        area={hit.area}
        outside={stationProblem(layout, hit.area.id, hit.station)?.kind === "outside"}
        kanbans={layout.kanbans}
        pescadores={layout.pescadores || []}
        viewOnly={viewOnly}
        onClose={onClose}
        onUpdate={stations.update}
        onRotate={stations.rotate}
        onPickArea={stations.pick}
        onRoute={onRouteToArea}
        timelapse={timelapse?.id === hit.station.id ? timelapse : null}
        onTimelapse={onTimelapse}
        onStopTimelapse={onStopTimelapse}
        onRemove={onRemove}
      />
    );
  }

  if (kanban) return <KanbanCard kanban={kanban} area={areaOfItem(layout, kanban.id)} viewOnly={viewOnly} selectedSlotId={selectedSlotId} onClose={onClose} onRename={onRenameKanban} onRotate={onRotateKanban} onOpen={onOpenKanban} />;

  if (area) {
    return (
      <AreaCard
        area={area}
        kanbans={layout.kanbans}
        pescadores={layout.pescadores || []}
        viewOnly={viewOnly}
        onClose={onClose}
        onUpdate={onUpdateArea}
        onRotate={onRotateArea}
        onFit={onFitArea}
        onRoute={onRouteToArea}
        onPickStation={stations.pick}
        onAddStation={stations.add}
        items={itemsInArea(layout, area.id)}
        onPickItem={onPickItem}
        onRemove={onRemove}
      />
    );
  }

  if (path || area) {
    const item = path || area;
    return (
      <aside className="log-card log-detail-card">
        <header>
          <span className={"log-card-icon " + (path ? "path" : "area")}>{path ? "R" : "A"}</span>
          <div>
            <span className="log-eyebrow">
              {path ? "Caminho" : "Área"} · {item.id}
            </span>
            <h3>{item.name}</h3>
          </div>
          <button className="log-close" onClick={onClose} aria-label="Fechar detalhes">
            <X size={16} />
          </button>
        </header>
        <dl className="log-facts">
          {path && (
            <div>
              <dt>Tipo</dt>
              <dd>{pathTypes[path.type]?.label || "Rota logística"}</dd>
            </div>
          )}
          <div>
            <dt>{path ? "Pontos" : "Vértices"}</dt>
            <dd>{item.points.length}</dd>
          </div>
          {path && (
            <div>
              <dt>Largura</dt>
              <dd>
                {viewOnly ? (
                  path.width + " m"
                ) : (
                  <label className="log-width">
                    <input type="number" min=".2" max="4" step=".1" value={path.width} onChange={(e) => onPathWidth(path.id, Number(e.target.value))} aria-label="Largura do caminho" /> m
                  </label>
                )}
              </dd>
            </div>
          )}
        </dl>
        {!viewOnly && (
          <HoldButton className="log-btn danger wide" onConfirm={onRemove} label={"Segure para remover " + (path ? "o caminho" : "a área")} title="Segure para remover (não dá para desfazer)">
            <Trash2 size={15} /> Segure para remover {path ? "caminho" : "área"}
          </HoldButton>
        )}
      </aside>
    );
  }

  return showHelp ? <HelpCard onClose={onCloseHelp} /> : null;
}
