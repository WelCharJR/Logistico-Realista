import { useState } from "react";
import { ArrowLeftRight, Check, ChevronLeft, ChevronUp, Moon, Sun } from "lucide-react";
import MobileSheet from "./MobileSheet.jsx";
import ListCard from "../hangar/ListCard.jsx";
import { syncLabel } from "../../domain/cloud/syncLabel.js";
import FodButton from "../tools/FodButton.jsx";
import ToolboxButton from "../tools/ToolboxButton.jsx";

const count = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : null);

// Folha do hangar (celular), no lugar do chip de baixo: fechada é só o puxador e um resumo; aberta
// mostra o hangar com "Trocar" e a lista (kanbans, áreas, salas…). Trocar de hangar é raro: fica
// aqui dentro, fora do caminho. nav: { hangars, onPick, theme, sync } (vem do MobileApp).
export default function HangarSheet({ layout, activeId, nav, toolbox, selected, onPickItem, onHeight }) {
  const [snap, setSnap] = useState("low");
  const [picking, setPicking] = useState(false);
  const here = nav.hangars.find((h) => h.id === activeId);
  const label = syncLabel(nav.sync ?? {});
  const dot = label && <span className={"log-sync-dot is-" + label.tone} aria-hidden="true" />;
  const summary = [count(layout.kanbans.length, "kanban", "kanbans"), count((layout.rooms || []).length, "sala", "salas"), count((layout.cabinets || []).filter((c) => c.model !== "quadro").length, "gaveteiro", "gaveteiros"), count((layout.cabinets || []).filter((c) => c.model === "quadro").length, "quadro", "quadros"), count((layout.brocarios || []).length, "brocário", "brocários"), count((layout.pescadores || []).length, "pescador", "pescadores")].filter(Boolean).join(" · ") || "Hangar vazio";
  const toSnap = (s) => {
    setSnap(s === "closed" ? "low" : s); // a folha do hangar não fecha: volta ao resumo
    if (s === "low" || s === "closed") setPicking(false);
  };
  return (
    <MobileSheet
      snap={snap}
      onSnap={toSnap}
      onHeight={onHeight}
      lowPx={64}
      peek={
        <div className="log-hsheet-peek">
          {dot}
          {toolbox.summary.drafts > 0 ? <small className="log-toolbox-peek">{toolbox.summary.drafts} na caixa, {toolbox.summary.drafts === 1 ? "não registrada" : "não registradas"}</small> : <small>{summary}</small>}
          <ChevronUp size={16} aria-hidden="true" />
        </div>
      }
    >
      {picking ? (
        <div className="log-hsheet-pick">
          <button className="log-btn ghost" onClick={() => setPicking(false)}>
            <ChevronLeft size={16} /> Voltar
          </button>
          {label && (
            <p className="log-m-sync" role="status">
              {dot}
              <span>{label.text}</span>
            </p>
          )}
          <div role="menu" aria-label="Hangares">
            {nav.hangars.map((h) => (
              <button key={h.id} role="menuitemradio" aria-checked={h.id === activeId} onClick={() => (setPicking(false), h.id !== activeId && nav.onPick(h.id))}>
                <span className="log-code">{h.id}</span>
                <span>{h.name || "Sem nome"}</span>
                {h.id === activeId && <Check size={15} />}
              </button>
            ))}
            {nav.theme && (
              <button role="menuitem" className="log-hsheet-theme" onClick={nav.theme.toggle}>
                {nav.theme.theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
                <span>Tema: {nav.theme.theme === "dark" ? "Escuro" : "Claro"}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <header className="log-hsheet-head">
            <div>
              <span className="log-eyebrow">Hangar</span>
              <p>
                <span className="log-code">{here?.id}</span>
                <b>{here?.name || "Sem nome"}</b>
              </p>
            </div>
            <FodButton compact />
            <ToolboxButton toolbox={toolbox} compact startView="faixa" />
            <button className="log-btn" onClick={() => (setPicking(true), setSnap("full"))}>
              <ArrowLeftRight size={15} /> Trocar
            </button>
          </header>
          <ListCard layout={layout} selected={selected} embedded onPick={(id) => (onPickItem(id), setSnap("low"))} />
        </>
      )}
    </MobileSheet>
  );
}
