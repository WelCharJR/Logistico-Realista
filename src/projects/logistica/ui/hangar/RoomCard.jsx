import { DoorClosed, DoorOpen, Trash2, TriangleAlert, X } from "lucide-react";
import HoldButton from "../common/HoldButton.jsx";
import { ROOM, ROOM_TYPES } from "../../domain/rooms/room.js";
import { isEntrance } from "../../domain/rooms/entrances.js";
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

// Cartão da sala ou entrada selecionada (PC e folha do celular): tipo, nome, comprimento,
// profundidade, parede, andar (não para entrada), escada própria (sala de cima), avisos e apagar
// (segurar 2 s; a última entrada não sai). rooms: useRooms. hallHeight: altura do hangar (andar de
// cima só com 8 m ou mais).
export default function RoomCard({ rooms, viewOnly, hallHeight, onClose }) {
  const { room, update, remove, warnings, model } = rooms;
  if (!room) return null;
  const upperOk = hallHeight >= ROOM.upperMinHeight;
  const entrance = isEntrance(room);
  const what = entrance ? "entrada" : "sala";
  const Icon = entrance ? DoorClosed : DoorOpen;
  return (
    <aside
      className="log-card log-detail-card log-room-card"
      aria-label={(entrance ? "Entrada " : "Sala ") + room.id}
    >
      <header>
        <div>
          <span className="log-eyebrow">
            <Icon size={13} /> {entrance ? "Entrada" : "Sala"}{" "}
            <span className="log-code">{room.id}</span>
          </span>
          {viewOnly ? (
            <h3>{room.name}</h3>
          ) : (
            <input
              className="log-title-input"
              maxLength={ROOM.nameMax}
              value={room.name}
              onChange={(e) => update({ name: e.target.value })}
              onBlur={(e) =>
                e.target.value !== finishName(room, e.target.value) &&
                update({ name: finishName(room, e.target.value) })
              }
              aria-label={"Nome da " + what}
            />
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
          {ROOM_TYPES[room.type].label} · {m(room.length)} × {m(room.depth)} ·{" "}
          {room.wall === "back" ? "parede do fundo" : "parede da frente"} ·{" "}
          {room.floor === 1 ? "andar de cima" : "térreo"}
        </p>
      ) : (
        <>
          <label className="log-yard-field">
            <span className="log-eyebrow">Tipo</span>
            <select
              className="log-select"
              value={room.type}
              onChange={(e) => update({ type: e.target.value })}
              aria-label="Tipo da sala"
            >
              {model.types.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          {[
            ["length", "Comprimento", ...model.ranges.length],
            ["depth", "Profundidade do bloco", ...model.ranges.depth],
          ].map(([key, label, lo, hi]) => (
            <label className="log-range" key={key}>
              <span>
                {label} <b>{m(room[key])}</b>
              </span>
              <input
                type="range"
                min={lo}
                max={hi}
                step={ROOM.step}
                value={room[key]}
                onChange={(e) => update({ [key]: Number(e.target.value) })}
                aria-label={label + " da " + what}
              />
              <small>
                De {lo} a {hi} m
              </small>
            </label>
          ))}
          <div className="log-yard-field">
            <span className="log-eyebrow">Parede</span>
            <div
              className="log-seg"
              role="group"
              aria-label={"Parede da " + what}
            >
              {WALLS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={room.wall === key ? "on" : ""}
                  aria-pressed={room.wall === key}
                  onClick={() => update({ wall: key })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {model.showFloor && (
            <div className="log-yard-field">
              <span className="log-eyebrow">Andar</span>
              <div className="log-seg" role="group" aria-label="Andar da sala">
                {FLOORS.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={room.floor === key ? "on" : ""}
                    aria-pressed={room.floor === key}
                    disabled={key === 1 && !upperOk && room.floor !== 1}
                    onClick={() => update({ floor: key })}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {!upperOk && (
                <small className="log-room-why">
                  O andar de cima precisa de um hangar com 8 m de altura.
                </small>
              )}
            </div>
          )}
          {model.showOwnStair && (
            <div className="log-yard-field">
              <button
                type="button"
                role="switch"
                aria-checked={room.ownStair !== false}
                className="log-switch"
                onClick={() => update({ ownStair: room.ownStair === false })}
              >
                <span>Escada própria</span>
                <i aria-hidden="true" />
              </button>
              <small className="log-room-why">
                Sem ela, sobe-se pela escada das entradas desta parede.
              </small>
            </div>
          )}
          {model.showSeparate && (
            <div className="log-yard-field">
              <button
                type="button"
                role="switch"
                aria-checked={room.separate === true}
                className="log-switch"
                onClick={() => update({ separate: room.separate !== true })}
              >
                <span>Separada do corredor</span>
                <i aria-hidden="true" />
              </button>
              <small className="log-room-why">
                Fora do corredor de cima: chega-se por uma entrada encostada nela.
              </small>
            </div>
          )}
          <p className="log-hall-note">
            Arraste a {what} no 3D para mudar o lugar ao longo da parede.
          </p>
          <div className="log-yard-actions">
            {model.canRemove ? (
              <HoldButton
                className="log-btn danger"
                onConfirm={remove}
                label={"Segure para apagar a " + what + " " + room.id}
                title="Segure 2 s para apagar"
              >
                <Trash2 size={15} /> Apagar
              </HoldButton>
            ) : (
              <button
                type="button"
                className="log-btn danger"
                disabled
                title={model.removeHint}
              >
                <Trash2 size={15} /> Apagar
              </button>
            )}
          </div>
          {!model.canRemove && (
            <small className="log-room-why">{model.removeHint}</small>
          )}
        </>
      )}
    </aside>
  );
}
