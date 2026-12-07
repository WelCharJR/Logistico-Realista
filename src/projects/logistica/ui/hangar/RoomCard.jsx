import { DoorOpen, Trash2, TriangleAlert, X } from "lucide-react";
import HoldButton from "../common/HoldButton.jsx";
import { ROOM, ROOM_TYPES } from "../../domain/rooms/room.js";
import { finishName } from "../../domain/rooms/roomEdits.js";

const WALLS = [
  ["back", "Fundo"],
  ["front", "Frente"],
];
const FLOORS = [
  [0, "Térreo"],
  [1, "Em cima"],
];
const m = (v) => v.toLocaleString("pt-BR") + " m";

// Cartão da sala selecionada (PC e folha do celular): tipo, nome, comprimento, profundidade, parede,
// andar, avisos e apagar (segurar 2 s). rooms: useRooms. hallHeight: altura do hangar (andar de cima
// só com 8 m ou mais).
export default function RoomCard({ rooms, viewOnly, hallHeight, onClose }) {
  const { room, update, remove, warnings } = rooms;
  if (!room) return null;
  const upperOk = hallHeight >= ROOM.upperMinHeight;
  return (
    <aside className="log-card log-detail-card log-room-card" aria-label={"Sala " + room.id}>
      <header>
        <div>
          <span className="log-eyebrow">
            <DoorOpen size={13} /> Sala <span className="log-code">{room.id}</span>
          </span>
          {viewOnly ? (
            <h3>{room.name}</h3>
          ) : (
            <input className="log-title-input" maxLength={ROOM.nameMax} value={room.name} onChange={(e) => update({ name: e.target.value })} onBlur={(e) => e.target.value !== finishName(room, e.target.value) && update({ name: finishName(room, e.target.value) })} aria-label="Nome da sala" />
          )}
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar">
          <X size={16} />
        </button>
      </header>

      {warnings.map((w) => (
        <p key={w} className="log-room-warn" role="status">
          <TriangleAlert size={14} /> {w}
        </p>
      ))}

      {viewOnly ? (
        <p className="log-hall-note">
          {ROOM_TYPES[room.type].label} · {m(room.length)} × {m(room.depth)} · {room.wall === "back" ? "parede do fundo" : "parede da frente"} · {room.floor === 1 ? "andar de cima" : "térreo"}
        </p>
      ) : (
        <>
          <label className="log-yard-field">
            <span className="log-eyebrow">Tipo</span>
            <select className="log-select" value={room.type} onChange={(e) => update({ type: e.target.value })} aria-label="Tipo da sala">
              {Object.entries(ROOM_TYPES).map(([key, t]) => (
                <option key={key} value={key}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          {[
            ["length", "Comprimento", ROOM.minLength, ROOM.maxLength],
            ["depth", "Profundidade", ROOM.minDepth, ROOM.maxDepth],
          ].map(([key, label, lo, hi]) => (
            <label className="log-range" key={key}>
              <span>
                {label} <b>{m(room[key])}</b>
              </span>
              <input type="range" min={lo} max={hi} step={ROOM.step} value={room[key]} onChange={(e) => update({ [key]: Number(e.target.value) })} aria-label={label + " da sala"} />
              <small>
                De {lo} a {hi} m
              </small>
            </label>
          ))}
          <div className="log-yard-field">
            <span className="log-eyebrow">Parede</span>
            <div className="log-seg" role="group" aria-label="Parede da sala">
              {WALLS.map(([key, label]) => (
                <button key={key} type="button" className={room.wall === key ? "on" : ""} aria-pressed={room.wall === key} onClick={() => update({ wall: key })}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="log-yard-field">
            <span className="log-eyebrow">Andar</span>
            <div className="log-seg" role="group" aria-label="Andar da sala">
              {FLOORS.map(([key, label]) => (
                <button key={key} type="button" className={room.floor === key ? "on" : ""} aria-pressed={room.floor === key} disabled={key === 1 && !upperOk && room.floor !== 1} onClick={() => update({ floor: key })}>
                  {label}
                </button>
              ))}
            </div>
            {!upperOk && <small className="log-room-why">O andar de cima precisa de um hangar com 8 m de altura.</small>}
          </div>
          <p className="log-hall-note">Arraste a sala no 3D para mudar o lugar ao longo da parede.</p>
          <div className="log-yard-actions">
            <HoldButton className="log-btn danger" onConfirm={remove} label={"Segure para apagar a sala " + room.id} title="Segure 2 s para apagar">
              <Trash2 size={15} /> Apagar
            </HoldButton>
          </div>
        </>
      )}
    </aside>
  );
}
