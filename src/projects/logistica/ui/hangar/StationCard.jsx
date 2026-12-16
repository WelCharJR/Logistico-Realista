import { useState } from "react";
import HoldButton from "../common/HoldButton.jsx";
import { ClipboardCheck, Clapperboard, Navigation, Plus, RotateCcw, RotateCw, Square, Trash2, TriangleAlert, X } from "lucide-react";
import { AIRCRAFT, AREA_TYPES, STAGES, hasStage, sanitizeArea, stageFromProgress, stationFit } from "../../domain/hangar/stationLayout.js";
import { STATION_TYPES } from "../../domain/stations/stations.js";
import { STATION_STATUS, stationState } from "../../domain/stations/stationStatus.js";
import { MATERIAL_LABEL, MATERIAL_TONE, materialText } from "../../domain/stations/materialText.js";

// Card de uma estação de montagem (dentro de uma área): situação (andon), peça, progresso,
// materiais, gabarito, timelapse e rota. virtual: stationArea(área, estação); area: a área dela.
// outside: a estação ficou fora da área (vértices editados).
export default function StationCard({ station: virtual, area, outside = false, kanbans, pescadores = [], viewOnly, onClose, onUpdate, onRotate, onRoute, onRemove, onPickArea, timelapse = null, onTimelapse = () => {}, onStopTimelapse = () => {} }) {
  const [newCode, setNewCode] = useState("");
  const a = sanitizeArea(virtual);
  const fit = stationFit(a);
  const type = AREA_TYPES[a.type];
  const state = stationState(a, kanbans, Date.now(), pescadores);
  const codes = [...new Set([...kanbans.flatMap((k) => k.slots.map((s) => s.code)), ...pescadores.flatMap((p) => p.boxes.flatMap((b) => b.cells.map((c) => c.code)))].filter(Boolean))].sort();
  const addMaterial = () => {
    const code = newCode.trim().toUpperCase();
    if (!code || (a.materials || []).includes(code)) return setNewCode("");
    onUpdate(a.id, { materials: [...(a.materials || []), code] });
    setNewCode("");
  };
  const jig = state.jig;
  const jigText =
    jig.status === "expired"
      ? `Vencida há ${-jig.left} dias`
      : jig.status === "due"
        ? `Vence em ${jig.left} dias`
        : jig.status === "ok"
          ? `Em dia · vence em ${jig.left} dias`
          : "Sem registro de verificação";
  const jigTone = { expired: "red", due: "amber", ok: "green" }[jig.status] || "gray";

  return (
    <aside className="log-card log-detail-card log-area-card">
      <header>
        <span className="log-card-icon area" style={{ background: type.color }}>
          E
        </span>
        <div>
          <span className="log-eyebrow">
            Estação {a.id} ·{" "}
            <button className="log-link" onClick={() => onPickArea(area.id)} title="Abrir o card da área">
              {area.name || area.id}
            </button>
          </span>
          <h3>{type.label + " " + AIRCRAFT[a.aircraft].label}</h3>
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar detalhes">
          <X size={16} />
        </button>
      </header>

      {(
        <div className={"log-andon-banner tone-" + STATION_STATUS[state.status].tone}>
          <span className="log-andon" aria-hidden="true">
            {["red", "yellow", "green"].map((c) => (
              <i key={c} className={c + (state.andon === c ? " on" : "")} />
            ))}
          </span>
          <div>
            <b>{STATION_STATUS[state.status].label}</b>
            {state.status !== state.manual && <small>definida automaticamente:</small>}
            {state.reasons.map((r) => (
              <small key={r} className="reason">
                {r}
              </small>
            ))}
            {state.warnings.map((w) => (
              <small key={w}>{w}</small>
            ))}
          </div>
        </div>
      )}

      {outside && (
        <p className="log-station-outside">
          <TriangleAlert size={14} /> Fora da área — arraste para dentro
        </p>
      )}

      <div className="log-area-form">
        <label>
          <span>Peça</span>
          <select disabled={viewOnly} value={a.type} onChange={(e) => onUpdate(a.id, { type: e.target.value })}>
            {STATION_TYPES.map((key) => (
              <option key={key} value={key}>
                {AREA_TYPES[key].label}
              </option>
            ))}
          </select>
        </label>
        {(
          <label>
            <span>Aeronave</span>
            <div className="log-seg">
              {Object.entries(AIRCRAFT).map(([key, ac]) => (
                <button key={key} type="button" disabled={viewOnly} className={a.aircraft === key ? "on" : ""} onClick={() => onUpdate(a.id, { aircraft: key })}>
                  {ac.label}
                </button>
              ))}
            </div>
          </label>
        )}
        {(
          <label>
            <span>Situação</span>
            <div className="log-seg log-seg-wrap">
              {Object.entries(STATION_STATUS).map(([key, st]) => (
                <button key={key} type="button" disabled={viewOnly} className={state.manual === key ? "on" : ""} onClick={() => onUpdate(a.id, { status: key })}>
                  <i className={"log-stock-dot tone-" + st.tone} />
                  {st.label}
                </button>
              ))}
            </div>
          </label>
        )}
        {hasStage(a.type) && (
          <label>
            <span>
              Progresso · <b>{Math.round(a.progress)}%</b>
            </span>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              disabled={viewOnly}
              value={a.progress}
              onChange={(e) => onUpdate(a.id, { progress: Number(e.target.value) })}
            />
            <small>
              {state.step.done ? "Concluída" : `Etapa ${state.step.index + 1} de ${state.step.total} · ${state.step.label}`} · peça em 3D: {STAGES[a.stage].label.toLowerCase()}
            </small>
          </label>
        )}
      </div>

      {a.type !== "jigs" && (
        <section className="log-area-section">
          <span className="log-eyebrow">Materiais da estação</span>
          <ul className="log-mat-list">
            {state.materials.map((mat) => (
              <li key={mat.code} className={"tone-" + MATERIAL_TONE[mat.status]}>
                <i className={"log-stock-dot tone-" + MATERIAL_TONE[mat.status]} title={MATERIAL_LABEL[mat.status]} />
                <b>{mat.code}</b>
                <span>{materialText(mat)}</span>
                {!viewOnly && (
                  <button onClick={() => onUpdate(a.id, { materials: a.materials.filter((c) => c !== mat.code) })} aria-label={"Remover " + mat.code}>
                    <X size={13} />
                  </button>
                )}
              </li>
            ))}
            {!state.materials.length && <li className="empty">Nenhum material ligado a esta estação.</li>}
          </ul>
          {!viewOnly && (
            <div className="log-mat-add">
              <input
                list="log-material-codes"
                value={newCode}
                placeholder="Código do material"
                onChange={(e) => setNewCode(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addMaterial()}
              />
              <datalist id="log-material-codes">
                {codes.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <button className="log-btn ghost" onClick={addMaterial} aria-label="Adicionar material">
                <Plus size={15} />
              </button>
            </div>
          )}
        </section>
      )}

      {(
        <section className="log-area-section">
          <span className="log-eyebrow">Gabarito</span>
          <div className={"log-jig tone-" + jigTone}>
            <div>
              <b>{a.jig?.code || "Sem código"}</b>
              <small>
                <span className="log-stock-badge">{jigText}</span>
              </small>
            </div>
            {!viewOnly && (
              <button
                onClick={() => onUpdate(a.id, { jig: { ...(a.jig || {}), code: a.jig?.code || "GAB-" + a.id, checkedAt: new Date().toISOString() } })}
                title="Registrar que o gabarito foi verificado hoje"
              >
                <ClipboardCheck size={14} /> Verifiquei
              </button>
            )}
          </div>
          {!viewOnly && (
            <label className="log-jig-interval">
              Verificar a cada
              <select value={a.jig?.intervalDays || 180} onChange={(e) => onUpdate(a.id, { jig: { ...(a.jig || {}), intervalDays: Number(e.target.value) } })}>
                {[90, 180, 365].map((d) => (
                  <option key={d} value={d}>
                    {d} dias
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>
      )}

      <dl className="log-facts">
        <div>
          <dt>Direção</dt>
          <dd className="log-rotate">
            {!viewOnly && (
              <button onClick={() => onRotate(a.id, -15)} aria-label="Girar a estação 15 graus para a esquerda">
                <RotateCcw size={14} />
              </button>
            )}
            <span>{Math.round((((virtual.rotation || 0) % 360) + 360) % 360)}°</span>
            {!viewOnly && (
              <button onClick={() => onRotate(a.id, 15)} aria-label="Girar a estação 15 graus para a direita">
                <RotateCw size={14} />
              </button>
            )}
          </dd>
        </div>
        <div>
          <dt>Modelo</dt>
          <dd>{fit.scale >= 0.999 ? "tamanho real" : "maquete " + Math.round(fit.scale * 100) + "%"}</dd>
        </div>
      </dl>

      {a.type !== "jigs" && (
        <div className="log-timelapse">
          {timelapse ? (
            <>
              <div className="log-timelapse-head">
                <span>
                  Timelapse · <b>{Math.round(timelapse.progress)}%</b> · {STAGES[stageFromProgress(timelapse.progress)].label}
                </span>
                <button className="log-btn ghost small" onClick={onStopTimelapse}>
                  <Square size={13} /> Parar
                </button>
              </div>
              <div className="log-timelapse-bar">
                <i style={{ clipPath: `inset(0 ${100 - (timelapse.progress)}% 0 0 round 99px)` }} />
                <span style={{ left: "34%" }} />
                <span style={{ left: "80%" }} />
              </div>
            </>
          ) : (
            <button className="log-btn ghost wide" onClick={() => onTimelapse(a.id)} title="Mostra a peça sendo montada de 0 a 100% (não muda o progresso salvo)">
              <Clapperboard size={15} /> Timelapse da montagem
            </button>
          )}
        </div>
      )}
      <button className="log-btn primary wide" onClick={() => onRoute(area.id)}>
        <Navigation size={15} /> Rota até a estação
      </button>
      {!viewOnly && <p className="log-hall-note">Com a estação selecionada: arraste a peça para mover (fica dentro da área), WASD empurra, R gira.</p>}
      {!viewOnly && (
        <HoldButton className="log-btn danger wide" onConfirm={onRemove} label="Segure para remover a estação" title="Segure para remover a estação (a área continua)">
          <Trash2 size={15} /> Segure para remover estação
        </HoldButton>
      )}
    </aside>
  );
}
