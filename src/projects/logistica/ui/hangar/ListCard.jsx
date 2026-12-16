import { useEffect, useRef, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { pathTypes } from "../../domain/constants.js";
import { AIRCRAFT, AREA_TYPES, sanitizeArea } from "../../domain/hangar/stationLayout.js";
import { STATION_STATUS } from "../../domain/stations/stationStatus.js";
import { areaSummary } from "../../domain/stations/stations.js";
import { filledCount } from "../../domain/pescador/pescadorEdits.js";
import { ROOM_TYPES } from "../../domain/rooms/room.js";

const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const meters = (m) => Number(m).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " m";
const EMPTY = {
  kanbans: "Nenhum kanban ainda. Use + Kanban.",
  areas: "Nenhuma área desenhada. Use a ferramenta Área.",
  paths: "Nenhum caminho desenhado. Use a ferramenta Caminho.",
  pescadores: "Nenhum armário pescador.",
  rooms: "Nenhuma sala.",
  cabinets: "Nenhum gaveteiro ou quadro.",
  brocarios: "Nenhum brocário.",
};

// Lista do layout em abas (canto inferior direito). Clicar seleciona e leva a câmera até o item.
// embedded: dentro de outra coisa (folha do hangar no celular), sem cartão próprio.
export default function ListCard({ layout, selected, onPick, onClose, embedded = false }) {
  const [tab, setTab] = useState("kanbans");
  const rowsRef = useRef(null);
  const tabsRef = useRef(null);
  const [more, setMore] = useState(false); // ainda há linhas abaixo (mostra o degradê)
  const checkMore = () => {
    const el = rowsRef.current;
    if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
  };
  // a linha selecionada (na cena ou na lista) fica sempre visível
  useEffect(() => {
    rowsRef.current?.querySelector(".log-row.active")?.scrollIntoView({ block: "nearest" });
    checkMore();
  }, [selected, tab, layout]);
  const tabs = [
    ["kanbans", "Kanbans", layout.kanbans.length],
    ["areas", "Áreas", layout.areas.length],
    ["paths", "Caminhos", layout.paths.length],
    ...((layout.pescadores || []).length ? [["pescadores", "Pescadores", layout.pescadores.length]] : []),
    ...((layout.cabinets || []).length ? [["cabinets", layout.cabinets.some((c) => c.model === "quadro") ? "Ferramentas" : "Gaveteiros", layout.cabinets.length]] : []),
    ...((layout.brocarios || []).length ? [["brocarios", "Brocários", layout.brocarios.length]] : []),
    ...((layout.rooms || []).length ? [["rooms", "Salas", layout.rooms.length]] : []),
  ];
  // abas que não cabem rolam de lado; o esmaecido na borda só aparece quando há mais à direita
  const [moreTabs, setMoreTabs] = useState(""); // "", "right", "left" ou "both"
  const checkTabs = () => {
    const el = tabsRef.current;
    if (!el) return;
    const right = el.scrollWidth - el.scrollLeft - el.clientWidth > 2, left = el.scrollLeft > 2;
    setMoreTabs(left && right ? "both" : left ? "left" : right ? "right" : "");
  };
  // a aba escolhida fica sempre à vista
  useEffect(() => {
    tabsRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    checkTabs();
  }, [tab, tabs.length]);
  let rows = [];
  if (tab === "kanbans")
    rows = layout.kanbans.map((k) => {
      const used = k.slots.filter((s) => s.code).length;
      const pct = Math.round((used / k.slots.length) * 100);
      return {
        id: k.id,
        name: k.name,
        sub: plural(used, "caixa ocupada", "caixas ocupadas"),
        pill: pct + "%",
        tone: pct >= 75 ? "high" : pct > 0 ? "mid" : "low",
        bar: pct,
      };
    });
  if (tab === "areas")
    rows = layout.areas.map((raw) => {
      // área com estações: tipo, quantas (ou a aeronave e o progresso da única) e a pior situação no selo
      const a = sanitizeArea(raw);
      const sum = areaSummary(raw, layout.kanbans, Date.now(), layout.pescadores || []);
      if (!sum.count) return { id: a.id, name: a.name, sub: `${a.points.length} vértices`, pill: "Área", tone: "area" };
      const detail = sum.count > 1 ? sum.count + " estações" : (sum.aircraft ? AIRCRAFT[sum.aircraft].label : "") + (sum.progress != null ? " · " + Math.round(sum.progress) + "%" : "");
      return {
        id: a.id,
        name: a.name,
        sub: AREA_TYPES[a.type].label + " · " + detail,
        pill: STATION_STATUS[sum.status].label,
        tone: "st-" + STATION_STATUS[sum.status].tone,
      };
    });
  if (tab === "pescadores")
    rows = (layout.pescadores || []).map((p) => ({
      id: p.id,
      name: p.name,
      sub: plural(p.boxes.length, "caixa", "caixas") + " · " + plural(p.boxes.reduce((n, b) => n + filledCount(b), 0), "caixinha preenchida", "caixinhas preenchidas"),
      pill: "Pescador",
      tone: "mid",
    }));
  if (tab === "cabinets")
    rows = (layout.cabinets || []).map((c) => ({
      id: c.id,
      name: c.name,
      sub: (c.model === "quadro" ? "quadro e prateleira" : plural((c.drawers || []).length, "gaveta", "gavetas")) + " · " + plural((c.drawers || []).reduce((n, d) => n + (d.tools || []).length, 0), "ferramenta", "ferramentas"),
      pill: c.model === "quadro" ? "Quadro" : "Gaveteiro",
      tone: "mid",
    }));
  if (tab === "brocarios")
    rows = (layout.brocarios || []).map((b) => {
      const bits = (b.bits || []).filter((x) => x.d);
      const widest = bits.reduce((max, x) => Math.max(max, x.d), 0);
      return {
        id: b.id,
        name: b.name,
        sub: plural(bits.length, "broca", "brocas") + (widest ? " · até Ø" + String(widest).replace(".", ",") + " mm" : ""),
        pill: "Brocário",
        tone: "mid",
      };
    });
  if (tab === "rooms")
    rows = (layout.rooms || []).map((r) => ({
      id: r.id,
      name: r.name,
      sub: (ROOM_TYPES[r.type]?.label || "Sala") + " · " + meters(r.length) + " × " + meters(r.depth) + " · " + (r.floor === 1 ? "andar de cima" : "térreo"),
      pill: "Sala",
      tone: "area",
    }));
  if (tab === "paths")
    rows = layout.paths.map((p) => ({
      id: p.id,
      name: p.name,
      sub: `${pathTypes[p.type]?.label || "Rota logística"} · ${meters(p.width)}`,
      pill: p.type === "pedestrian" ? "Pessoas" : "Logística",
      tone: p.type === "pedestrian" ? "road" : "route",
    }));

  return (
    <section className={embedded ? "log-list-card log-list-embed" : "log-card log-list-card"}>
      <div className="log-tabs">
        <div className="log-tabs-scroll" role="tablist" ref={tabsRef} onScroll={checkTabs} onWheel={(e) => tabsRef.current && Math.abs(e.deltaY) > Math.abs(e.deltaX) && (tabsRef.current.scrollLeft += e.deltaY)} data-more={moreTabs || undefined}>
          {tabs.map(([key, label, count]) => (
            <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
              {label} <em>{count}</em>
            </button>
          ))}
        </div>
        {onClose && (
          <button className="log-close log-tabs-close" onClick={onClose} aria-label="Recolher lista" title="Recolher lista">
            <X size={15} />
          </button>
        )}
      </div>
      <div className="log-rows" ref={rowsRef} onScroll={checkMore} data-more={more || undefined}>
        {rows.length ? (
          rows.map((r) => (
            <button key={r.id} className={"log-row" + (selected === r.id ? " active" : "")} onClick={() => onPick(r.id)} title={(r.name?.trim() || "Sem nome") + "\n" + r.sub}>
              <span className="log-row-id"><span className="log-code">{r.id}</span></span>
              <span className="log-row-main">
                {r.name?.trim() ? <b>{r.name}</b> : <b className="log-unnamed">Sem nome</b>}
                <small>{r.sub}</small>
              </span>
              {r.bar !== undefined && (
                <span className="log-row-bar" aria-hidden="true">
                  <i style={{ clipPath: `inset(0 ${100 - (r.bar)}% 0 0 round 99px)` }} />
                </span>
              )}
              <span className={"log-pill " + r.tone}>{r.pill}</span>
              <ChevronRight size={15} className="log-row-chevron" />
            </button>
          ))
        ) : (
          <p className="log-empty">{EMPTY[tab]}</p>
        )}
      </div>
    </section>
  );
}
