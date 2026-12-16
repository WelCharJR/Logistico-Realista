import HoldButton from "../common/HoldButton.jsx";
import AreaItems from "./AreaItems.jsx";
import AreaStations from "./AreaStations.jsx";
import { Navigation, RotateCcw, RotateCw, Trash2, X } from "lucide-react";
import { AREA_TYPES, orientedRect, presetSize, sanitizeArea } from "../../domain/hangar/stationLayout.js";
import { STATION_STATUS } from "../../domain/stations/stationStatus.js";
import { areaStations, areaSummary } from "../../domain/stations/stations.js";

const m = (v) => String(v).replace(".", ",");

// Card da área (célula): nome, tipo (cor, nome no chão, sugestão do "+ Estação"), resumo das
// estações, a lista "Nesta área", itens dela, direção, rota e remover. A estação tem o card dela.
export default function AreaCard({ area: rawArea, kanbans, pescadores = [], viewOnly, onClose, onUpdate, onRotate, onFit, onRoute, onRemove, onPickStation, onAddStation, items = [], onPickItem = () => {} }) {
  const a = sanitizeArea(rawArea);
  const rect = orientedRect(a.points);
  const type = AREA_TYPES[a.type];
  const sum = areaSummary(rawArea, kanbans, Date.now(), pescadores);
  const only = sum.count === 1 ? areaStations(rawArea)[0] : null;
  const size = only && presetSize(only.type, only.aircraft);
  const offSize = size && (Math.abs(rect.length - Math.max(...size)) > 0.3 || Math.abs(rect.width - Math.min(...size)) > 0.3);

  return (
    <aside className="log-card log-detail-card log-area-card">
      <header>
        <span className="log-card-icon area" style={{ background: type.color }}>
          A
        </span>
        <div>
          <span className="log-eyebrow">Área · {a.id}</span>
          {viewOnly ? (
            <h3>{a.name}</h3>
          ) : (
            <input className="log-title-input" maxLength={80} value={a.name} onChange={(e) => onUpdate(a.id, { name: e.target.value })} aria-label="Nome da área" />
          )}
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar detalhes">
          <X size={16} />
        </button>
      </header>

      {sum.count > 0 && (
        <div className={"log-andon-banner tone-" + STATION_STATUS[sum.status].tone}>
          <span className="log-andon" aria-hidden="true">
            {["red", "yellow", "green"].map((c) => (
              <i key={c} className={c + (sum.andon === c ? " on" : "")} />
            ))}
          </span>
          <div>
            <b>{STATION_STATUS[sum.status].label}</b>
            {sum.count > 1 && <small>pior situação entre {sum.count} estações</small>}
          </div>
        </div>
      )}

      <div className="log-area-form">
        <label>
          <span>Tipo da área</span>
          <select disabled={viewOnly} value={a.type} onChange={(e) => onUpdate(a.id, { type: e.target.value })}>
            {Object.entries(AREA_TYPES).map(([key, t]) => (
              <option key={key} value={key}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <AreaStations key={rawArea.id} area={rawArea} kanbans={kanbans} pescadores={pescadores} viewOnly={viewOnly} onPick={onPickStation} onAdd={onAddStation} />

      <dl className="log-facts">
        <div>
          <dt>Tamanho</dt>
          <dd>
            {m(rect.length.toFixed(1))} × {m(rect.width.toFixed(1))} m
          </dd>
        </div>
        <div>
          <dt>Direção</dt>
          <dd className="log-rotate">
            {!viewOnly && (
              <button onClick={() => onRotate(a.id, -15)} aria-label="Girar a área 15 graus para a esquerda">
                <RotateCcw size={14} />
              </button>
            )}
            <span>{Math.round(((((rect.angle * 180) / Math.PI) % 180) + 180) % 180)}°</span>
            {!viewOnly && (
              <button onClick={() => onRotate(a.id, 15)} aria-label="Girar a área 15 graus para a direita">
                <RotateCw size={14} />
              </button>
            )}
          </dd>
        </div>
      </dl>

      <AreaItems items={items} onPick={onPickItem} />
      <button className="log-btn primary wide" onClick={() => onRoute(a.id)}>
        <Navigation size={15} /> Rota até a área
      </button>
      {!viewOnly && offSize && (
        <button className="log-btn ghost wide" onClick={() => onFit(a.id)} title="Refaz a área como retângulo no tamanho certo para a estação, em volta dela">
          Ajustar ao tamanho da estação ({m(Math.max(...size))} × {m(Math.min(...size))} m)
        </button>
      )}
      {!viewOnly && <p className="log-hall-note">Com a área selecionada: arraste o piso para mover (as estações vão junto), WASD empurra, R gira.</p>}
      {!viewOnly && (
        <HoldButton className="log-btn danger wide" onConfirm={onRemove} label="Segure para remover a área" title="Segure para remover a área e as estações dela">
          <Trash2 size={15} /> Segure para remover área
        </HoldButton>
      )}
    </aside>
  );
}
