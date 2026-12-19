import AreaTag from "./AreaTag.jsx";
import ToolboxButton from "../tools/ToolboxButton.jsx";
import { ChevronLeft, ChevronRight, Plus, RotateCcw, RotateCw, Trash2, Wrench, X } from "lucide-react";
import { useEffect, useState } from "react";
import { TOOL_TYPES } from "../../domain/tools/toolTypes.js";
import { areaName, isBoard } from "../../domain/tools/cabinet.js";
import { refKey } from "../../domain/tools/toolbox.js";
import { drawerSummary, toolBadge } from "./toolBadge.js";
import ToolEditor, { NewToolForm } from "./ToolEditor.jsx";

const DEPTH = { rasa: "rasa", funda: "funda", quadro: "nos ganchos", prateleira: "embaixo" };

// Cartão do gaveteiro (vista B): lista de gavetas; com uma gaveta aberta, a lista das ferramentas
// dela (código, nome, estado) e o editor da ferramenta escolhida. cab = o que useCabinet devolve.
// boxView: como a caixa de ferramentas abre daqui ("faixa" no celular).
export default function CabinetCard({ cab, viewOnly, onClose, area, boxView }) {
  const { cabinet, openDrawer, toolId } = cab;
  const [adding, setAdding] = useState(false);
  const now = Date.now();
  const drawer = openDrawer && cabinet.drawers.find((d) => d.id === openDrawer.drawerId);
  const tool = drawer?.tools.find((t) => t.id === toolId);
  // separadas na caixa aberta: já saíram da gaveta, mas ainda sem registro
  const apart = new Set((cab.toolbox?.items || []).filter((i) => i.state === "separada").map((i) => i.key));
  const inBox = (t) => apart.has(refKey({ cabinetId: cabinet.id, toolId: t.id }));
  useEffect(() => setAdding(false), [drawer?.id]); // outra gaveta: fecha o formulário de nova ferramenta
  const board = isBoard(cabinet); // quadro de ferramentas: áreas "Quadro" e "Prateleira" no lugar das gavetas
  return (
    <aside className="log-card log-detail-card log-cabinet-card">
      <header>
        <div>
          <span className="log-eyebrow">
            {board ? "Quadro de ferramentas" : "Gaveteiro"} <span className="log-code">{cabinet.id}</span>
          </span>
          {viewOnly ? (
            <h3>{cabinet.name}</h3>
          ) : (
            <input className="log-title-input" maxLength={80} value={cabinet.name} onChange={(e) => cab.rename(e.target.value)} aria-label={board ? "Nome do quadro" : "Nome do gaveteiro"} />
          )}
          {area !== undefined && <AreaTag area={area} />}
        </div>
        <button className="log-close" onClick={onClose} aria-label={board ? "Fechar quadro" : "Fechar gaveteiro"}>
          <X size={16} />
        </button>
      </header>
      <ToolboxButton toolbox={cab.toolbox} startView={boxView} />
      {!drawer ? (
        <>
          <ol className="log-drawer-list">
            {cabinet.drawers.map((d) => {
              const problem = d.tools.some((t) => toolBadge(t, now).tone !== "green");
              return (
                <li key={d.id}>
                  <button onClick={() => cab.openDrawerById(d.id)}>
                    <b>{areaName(d.id)}</b>
                    <small>
                      {DEPTH[d.depth]} · {drawerSummary(d, now, inBox)}
                    </small>
                    {problem && <span className="log-drawer-dot" aria-label="tem ferramenta fora ou a calibrar" />}
                    <ChevronRight size={16} />
                  </button>
                </li>
              );
            })}
          </ol>
          {!viewOnly && (
            <div className="log-cabinet-actions">
              <button className="log-btn" onClick={() => cab.rotate(-15)} title="Girar 15° para a esquerda">
                <RotateCcw size={15} />
              </button>
              <button className="log-btn" onClick={() => cab.rotate(15)} title="Girar 15° para a direita">
                <RotateCw size={15} />
              </button>
              <button className="log-btn danger" onClick={cab.remove}>
                <Trash2 size={15} /> Remover
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="log-drawer-head">
            <button className="log-btn" onClick={cab.closeDrawer} title={board ? "Voltar (Esc)" : "Fechar a gaveta (Esc)"}>
              <ChevronLeft size={15} /> {board ? "Quadro" : "Gavetas"}
            </button>
            <span>
              <b>{areaName(drawer.id)}</b> <small>{DEPTH[drawer.depth]} · {drawerSummary(drawer, now, inBox)}</small>
            </span>
          </div>
          <ul className="log-tool-list">
            {drawer.tools.map((t) => {
              const badge = toolBadge(t, now, inBox(t));
              return (
                <li key={t.id}>
                  <button className={"tone-" + badge.tone + (t.id === toolId ? " selected" : "")} onClick={() => cab.pickTool(t.id)}>
                    <Wrench size={15} />
                    <span>
                      <b>
                        <span className="log-code">{t.code || t.id}</span> {t.name || TOOL_TYPES[t.type]?.label || t.type}
                      </b>
                      <span className="log-stock-badge">{badge.label}</span>
                    </span>
                  </button>
                </li>
              );
            })}
            {!drawer.tools.length && <small className="log-empty">{board ? "Nada aqui ainda." : "Gaveta vazia."}</small>}
          </ul>
          {tool && <ToolEditor key={tool.id} tool={tool} viewOnly={viewOnly} cab={cab} now={now} inBox={inBox(tool)} />}
          {!viewOnly &&
            (adding ? (
              <NewToolForm onAdd={(t) => cab.addTool(t) && setAdding(false)} onCancel={() => setAdding(false)} />
            ) : (
              <button className="log-btn primary" onClick={() => setAdding(true)}>
                <Plus size={15} /> Ferramenta
              </button>
            ))}
        </>
      )}
    </aside>
  );
}
