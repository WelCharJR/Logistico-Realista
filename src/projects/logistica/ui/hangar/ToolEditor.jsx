import { ClipboardCheck, LogIn, LogOut, Trash2 } from "lucide-react";
import { useState } from "react";
import { TOOL_TYPES, defaultSize } from "../../domain/tools/toolTypes.js";
import { toolStatus } from "../../domain/tools/toolStatus.js";
import { isSetCase } from "../../domain/tools/rivetSets.js";
import { toolBadge } from "./toolBadge.js";
import StampCaseFields from "./StampCaseFields.jsx";

const sizesOf = (type) => Object.keys(TOOL_TYPES[type]?.sizes || {});
const SIZE_LABEL = { compacta: "Compacta", grande: "Grande", unica: "Única", "2x": "2X", "3x": "3X", "4x": "4X" };

function TypeFields({ type, size, onType, onSize, disabled }) {
  const sizes = sizesOf(type);
  return (
    <>
      <label>
        Tipo
        <select disabled={disabled} value={TOOL_TYPES[type] ? type : ""} onChange={(e) => onType(e.target.value)}>
          {!TOOL_TYPES[type] && <option value="">{type || "—"}</option>}
          {Object.entries(TOOL_TYPES).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      {sizes.length > 1 && (
        <label>
          Tamanho
          <select disabled={disabled} value={size || defaultSize(type)} onChange={(e) => onSize(e.target.value)}>
            {sizes.map((s) => (
              <option key={s} value={s}>
                {SIZE_LABEL[s] || s}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

// Campos da ferramenta escolhida: código, nome, tipo, saída/devolução e calibração.
export default function ToolEditor({ tool, viewOnly, cab, now }) {
  const [who, setWho] = useState("");
  const { calibration } = toolStatus(tool, now);
  const badge = toolBadge(tool, now);
  return (
    <div className="kanban-slot-editor log-tool-editor">
      <span className="log-eyebrow">
        Ferramenta <span className="log-code">{tool.id}</span>
      </span>
      <div className={"log-stock-row tone-" + badge.tone}>
        <span className="log-stock-badge">{badge.label}</span>
      </div>
      <label>
        Código
        <input disabled={viewOnly} value={tool.code} onChange={(e) => cab.updateTool({ code: e.target.value })} placeholder="Ex.: FER-0187" />
      </label>
      <label>
        Nome
        <input disabled={viewOnly} value={tool.name} onChange={(e) => cab.updateTool({ name: e.target.value })} placeholder='Ex.: Furadeira pneumática 1/4"' />
      </label>
      <TypeFields type={tool.type} size={tool.size} disabled={viewOnly} onType={(type) => cab.updateTool({ type })} onSize={(size) => cab.updateTool({ size })} />
      {isSetCase(tool.type) && <StampCaseFields key={tool.id} tool={tool} viewOnly={viewOnly} onChange={(stamps) => cab.updateTool({ stamps })} onSlot={cab.setStampSlot} />}
      {!viewOnly &&
        (tool.out ? (
          <button className="log-btn" onClick={cab.checkIn}>
            <LogIn size={15} /> Devolvida ao lugar
          </button>
        ) : (
          <form
            className="log-out-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (who.trim()) cab.checkOut(who), setWho("");
            }}
          >
            <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="Quem pegou?" aria-label="Quem pegou a ferramenta" />
            <button className="log-btn" type="submit" disabled={!who.trim()}>
              <LogOut size={15} /> Saída
            </button>
          </form>
        ))}
      <label>
        Validade da calibração (dias)
        <input type="number" min="1" disabled={viewOnly} value={tool.calibrationDays ?? ""} placeholder="Sem calibração" onChange={(e) => cab.updateTool({ calibrationDays: e.target.value })} />
      </label>
      <small>{tool.calibratedAt ? `Calibrada em ${new Date(tool.calibratedAt).toLocaleDateString("pt-BR")}` + (calibration ? (calibration.left < 0 ? ` · venceu há ${-calibration.left} dias` : ` · vence em ${calibration.left} dias`) : "") : "Sem calibração registrada"}</small>
      {!viewOnly && (
        <div className="log-cabinet-actions">
          <button className="log-btn" onClick={cab.calibrate} title="Registrar calibração hoje">
            <ClipboardCheck size={15} /> Calibrada hoje
          </button>
          <button className="log-btn danger" onClick={cab.removeTool}>
            <Trash2 size={15} /> Remover
          </button>
        </div>
      )}
    </div>
  );
}

// Nova ferramenta na gaveta aberta. onAdd devolve false quando não cabe (o aviso aparece em cima).
export function NewToolForm({ onAdd, onCancel }) {
  const [t, setT] = useState({ type: "parafusadeira", size: "compacta", code: "", name: "" });
  const set = (patch) => setT((p) => ({ ...p, ...patch }));
  return (
    <form
      className="kanban-slot-editor log-tool-editor"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd(t);
      }}
    >
      <span className="log-eyebrow">Nova ferramenta</span>
      <TypeFields type={t.type} size={t.size} onType={(type) => set({ type, size: sizesOf(type).includes("grande") ? "grande" : sizesOf(type)[0] })} onSize={(size) => set({ size })} />
      <label>
        Código
        <input value={t.code} onChange={(e) => set({ code: e.target.value })} placeholder="Ex.: FER-0187" autoFocus />
      </label>
      <label>
        Nome
        <input value={t.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Parafusadeira 12 V" />
      </label>
      <div className="log-cabinet-actions">
        <button className="log-btn primary" type="submit">
          Adicionar
        </button>
        <button className="log-btn" type="button" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
