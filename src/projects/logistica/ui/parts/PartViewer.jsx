import { useEffect, useRef, useState } from "react";
import { Ruler, Rotate3d, Upload, Trash2 } from "lucide-react";
import { defaultUpright, fitsScreen, loadCalibration, saveCalibration } from "../../domain/parts/calibration.js";
import { statusText } from "../../domain/parts/partSource.js";
import { createPartStage } from "../../scene/parts/partStage.js";
import { sizeMm } from "../../scene/parts/partGeometry.js";
import CalibrationCard from "./CalibrationCard.jsx";
import UploadModel from "./UploadModel.jsx";
import { askConfirm } from "../common/dialogs.js";

const store = () => (typeof localStorage === "undefined" ? null : localStorage);
const mm = (v) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inches = (v) => (v / 25.4).toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

function Measures({ state }) {
  if (state.source === "norm") {
    const { spec } = state;
    return (
      <dl className="log-part-dims">
        {spec.thread && (
          <div className="log-part-dim">
            <dt>Rosca</dt>
            <dd>{spec.thread}</dd>
          </div>
        )}
        {Object.entries(spec.dims).map(([k, v]) => (
          <div key={k} className="log-part-dim">
            <dt>{spec.dimLabels[k] ?? k}</dt>
            <dd>
              {spec.approx.includes(k) ? "≈ " : ""}
              {mm(v)} mm <small>({inches(v)}")</small>
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  if (!state.group) return null;
  // medidas da peça já deitada, da maior para a menor (o eixo do arquivo não importa)
  const [x, y, z] = sizeMm(state.group).sort((a, b) => b - a);
  const rows = [["Comprimento", x], ["Largura", y], ["Altura", z]];
  return (
    <dl className="log-part-dims">
      {rows.map(([label, v]) => (
        <div key={label} className="log-part-dim">
          <dt>{label}</dt>
          <dd>{mm(v)} mm</dd>
        </div>
      ))}
    </dl>
  );
}

function Finish({ state }) {
  const f = state.source === "norm" ? state.spec.finish : { label: state.entry?.finish || "Acabamento não informado", color: state.entry?.color };
  return (
    <p className="log-part-finish">
      {f.color && <span className="log-part-swatch" style={{ backgroundColor: f.color }} />}
      {f.label}
    </p>
  );
}

// Janela "Conferir peça": uma unidade da peça em 3D (girar e aproximar) ou no tamanho real da tela
// (calibrado com um cartão), com as medidas em mm e o acabamento.
export default function PartViewer({ check }) {
  const { state } = check;
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const [mode, setMode] = useState("orbit");
  const [view, setView] = useState("front");
  const [ppm, setPpm] = useState(() => loadCalibration(store()));
  const [calibrating, setCalibrating] = useState(false);
  const [box, setBox] = useState({ width: 1, height: 1 });
  const [uploading, setUploading] = useState(false);
  const [uprightChoice, setUprightChoice] = useState(null); // null: segue o formato da área (celular em pé)
  const [actionMsg, setActionMsg] = useState("");
  const upright = uprightChoice ?? defaultUpright(box);

  useEffect(() => {
    // canvas novo a cada montagem: o dispose() derruba o contexto WebGL do canvas de propósito, e o
    // StrictMode (dev) monta duas vezes — reaproveitar o canvas dava um contexto já perdido
    const canvas = document.createElement("canvas");
    wrapRef.current.prepend(canvas);
    const stage = createPartStage(canvas, { pixelRatio: Math.min(window.devicePixelRatio || 1, 2) });
    stageRef.current = stage;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      stage.resize(width, height);
      setBox({ width, height });
    });
    ro.observe(wrapRef.current);
    // Esc fecha só esta janela (captura antes dos atalhos do hangar e do cartão por trás).
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      check.close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      ro.disconnect();
      window.removeEventListener("keydown", onKey, true);
      stage.dispose();
      canvas.remove();
      stageRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (state?.group) stageRef.current?.show(state.group);
    else stageRef.current?.clear();
  }, [state?.group]);

  const real = mode === "real" && ppm && !calibrating;
  useEffect(() => {
    stageRef.current?.setMode(real ? { real: ppm, view, upright } : "orbit");
  }, [real, ppm, view, upright]);

  if (!state) return null;
  const hasPart = state.status === "ok" && state.group;
  const fits = hasPart && real ? fitsScreen(sizeMm(state.group), box, ppm, upright) : true;
  const message = statusText(state.status === "ok" && state.size?.suspicious ? "suspicious" : state.status, { label: state.label });
  const entry = state.source === "upload" ? state.entry : null;
  const chooseReal = () => {
    setMode("real");
    if (!ppm) setCalibrating(true);
  };
  const saveCalib = (v) => {
    saveCalibration(store(), v);
    setPpm(v);
    setCalibrating(false);
  };

  return (
    <div className="kanban-backdrop log-part-backdrop" onClick={check.close}>
      <div className="kanban-modal log-part-modal" role="dialog" aria-label="Conferir peça" onClick={(e) => e.stopPropagation()}>
        <header>
          <div>
            <span className="log-eyebrow">Conferir peça</span>
            <h2 className="log-code-title">{state.code}</h2>
            <small>{state.source === "norm" ? state.spec.label : state.name || "Modelo cadastrado"}</small>
          </div>
          <button onClick={check.close}>Fechar</button>
        </header>
        <div className="log-part-body">
          <div className="log-part-view">
            <div className="log-part-tabs" role="tablist">
              <button type="button" className={mode === "orbit" ? "on" : ""} onClick={() => setMode("orbit")}><Rotate3d size={15} /> 3D</button>
              <button type="button" className={mode === "real" ? "on" : ""} onClick={chooseReal}><Ruler size={15} /> Tamanho real</button>
              {mode === "real" && ppm && !calibrating && (
                <>
                  <select value={view} onChange={(e) => setView(e.target.value)} aria-label="Vista">
                    <option value="front">De frente</option>
                    <option value="side">De cima</option>
                  </select>
                  <select value={upright ? "up" : "flat"} onChange={(e) => setUprightChoice(e.target.value === "up")} aria-label="Posição da peça">
                    <option value="flat">Deitada</option>
                    <option value="up">Em pé</option>
                  </select>
                  <button type="button" onClick={() => setCalibrating(true)}>Calibrar de novo</button>
                </>
              )}
            </div>
            <div className="log-part-canvas" ref={wrapRef}>
              {!hasPart && <p className="log-part-empty">{state.status === "loading" ? "Abrindo o modelo…" : message}</p>}
              {calibrating && mode === "real" && <CalibrationCard initial={ppm ?? 6} onSave={saveCalib} onCancel={ppm ? () => setCalibrating(false) : () => { setCalibrating(false); setMode("orbit"); }} />}
            </div>
            <small className="log-part-legend">
              Régua: marcas a cada 1 mm, maiores a cada 5 e 10 mm.
              {real && !fits && " A peça é maior que a tela neste tamanho: aparece cortada."}
              {mode === "orbit" && hasPart && " Arraste para girar; role ou pince para aproximar."}
            </small>
          </div>
          <aside className="log-part-info">
            {hasPart && <Measures state={state} />}
            {hasPart && <Finish state={state} />}
            {hasPart && message && <p className="log-part-warn">{message}</p>}
            {state.fromNormButton && <p className="log-part-warn">Peça padrão da norma — o modelo cadastrado deste código ainda não está neste aparelho.</p>}
            {state.source === "upload" && state.status === "offlineNotDownloaded" && state.normOk && (
              <button type="button" onClick={state.showNorm}>Ver a peça padrão da norma</button>
            )}
            <p className="log-part-source">
              {state.source === "norm" && !state.fromNormButton && "Gerada pelas medidas da norma (unidade nova, sem desgaste)."}
              {entry && `Modelo cadastrado${entry.updated_by ? " por " + entry.updated_by : ""}.`}
            </p>
            {check.canEdit && !uploading && (
              <div className="log-part-actions">
                <button type="button" onClick={() => setUploading(true)}><Upload size={14} /> {entry ? "Trocar modelo" : "Cadastrar modelo"}</button>
                {entry && (
                  <button
                    type="button"
                    className="danger"
                    onClick={async () => {
                      if (!(await askConfirm({ title: "Apagar o modelo cadastrado deste código?", confirm: "Apagar", danger: true }))) return;
                      const r = await check.remove();
                      setActionMsg(r.error || r.warning || "");
                    }}
                  >
                    <Trash2 size={14} /> Apagar modelo
                  </button>
                )}
              </div>
            )}
            {check.canEdit && uploading && (
              <UploadModel
                check={check}
                replacing={Boolean(entry)}
                onDone={(warning) => {
                  setUploading(false);
                  setActionMsg(warning || "");
                }}
              />
            )}
            {actionMsg && <p className="log-part-error" role="alert">{actionMsg}</p>}
          </aside>
        </div>
      </div>
    </div>
  );
}
