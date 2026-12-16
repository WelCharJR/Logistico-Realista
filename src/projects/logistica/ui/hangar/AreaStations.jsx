import { useState } from "react";
import { Plus } from "lucide-react";
import { AIRCRAFT, AREA_TYPES, sanitizeArea } from "../../domain/hangar/stationLayout.js";
import { STATION_TYPES, areaStations, stationArea } from "../../domain/stations/stations.js";
import { STATION_STATUS, stationState } from "../../domain/stations/stationStatus.js";

// "Nesta área": as estações da área com a situação de cada uma (clicar abre a estação) e o
// "+ Estação" (peça sugerida: a do tipo da área, se for de estação; senão asa).
export default function AreaStations({ area, kanbans, pescadores = [], viewOnly, onPick, onAdd }) {
  const a = sanitizeArea(area);
  const [type, setType] = useState(STATION_TYPES.includes(a.type) ? a.type : "wing");
  const [aircraft, setAircraft] = useState(a.aircraft);
  const now = Date.now();
  const list = areaStations(area).map((s) => {
    const v = sanitizeArea(stationArea(area, s));
    return { id: s.id, v, status: stationState(v, kanbans, now, pescadores).status };
  });
  return (
    <section className="log-area-section">
      <span className="log-eyebrow">Nesta área · {list.length ? list.length + (list.length > 1 ? " estações" : " estação") : "nenhuma estação"}</span>
      {list.length > 0 && (
        <ul className="log-area-stations">
          {list.map(({ id, v, status }) => (
            <li key={id}>
              <button onClick={() => onPick(id)} title="Abrir a estação">
                <i className={"log-stock-dot tone-" + STATION_STATUS[status].tone} />
                <b>{AREA_TYPES[v.type].label + " " + AIRCRAFT[v.aircraft].label}</b>
                <span>
                  {STATION_STATUS[status].label}
                  {v.type !== "jigs" ? " · " + Math.round(v.progress) + "%" : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!viewOnly && a.type !== "pickup" && (
        <div className="log-station-add">
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Peça da nova estação">
            {STATION_TYPES.map((key) => (
              <option key={key} value={key}>
                {AREA_TYPES[key].label}
              </option>
            ))}
          </select>
          <div className="log-seg">
            {Object.entries(AIRCRAFT).map(([key, ac]) => (
              <button key={key} type="button" className={aircraft === key ? "on" : ""} onClick={() => setAircraft(key)}>
                {ac.label}
              </button>
            ))}
          </div>
          <button className="log-btn ghost wide" onClick={() => onAdd(area.id, type, aircraft)}>
            <Plus size={15} /> Estação
          </button>
        </div>
      )}
    </section>
  );
}
