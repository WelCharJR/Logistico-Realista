import { useState } from "react";
import { areaName } from "../../domain/tools/cabinet.js";
import { DoorOpen, Wrench, Clock, Package, PackageCheck, PackageX, CircleHelp, Search, Star, TriangleAlert, X } from "lucide-react";
import { STATUS, checkedText, countStatus } from "../../domain/stock/stock.js";
import { spreadByHangar } from "../../domain/search/searchFactory.js";
import { toolBadge } from "../hangar/toolBadge.js";
import { ROOM_TYPES } from "../../domain/rooms/room.js";

const STATUS_ICON = { full: PackageCheck, ok: PackageCheck, low: TriangleAlert, out: PackageX, unknown: CircleHelp };
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);

// Detalhe de um kanban na busca: quanto tem e o aviso quando não dá para confiar no número.
function stockDetail({ stock, unit }) {
  if (stock.status === "unknown") return checkedText(stock.lastDays) + " · pode não ter mais";
  if (stock.status === "out") return "Caixa vazia · " + checkedText(stock.lastDays);
  const stale = stock.staleBoxes ? " · " + plural(stock.staleBoxes, "caixa sem conferência", "caixas sem conferência") : "";
  return stock.qty + " " + (unit || "un") + " em " + plural(stock.boxes - stock.staleBoxes, "caixa", "caixas") + stale;
}

// Busca de material da barra de cima: campo, favoritos, buscas recentes e resultados
// ("H-02 · K-01" + código; onPickResult(kanban, slot, buildingId)).
// disabled: o campo fica desligado com o placeholder dado.
export default function SearchBox({ query, onQuery, searchResults, searchGroups = [], onPickResult, toolResults = [], onPickTool = () => {}, pescadorResults = [], onPickPescador = () => {}, roomResults = [], onPickRoom = () => {}, recent = [], favs = [], onToggleFav = () => {}, disabled = false, placeholder = "Buscar material, ferramenta ou sala…" }) {
  const fav = favs.includes(query.trim().toUpperCase());
  if (disabled)
    return (
      <div className="log-search log-search-off">
        <Search size={16} aria-hidden="true" />
        <input id="log-search-input" value="" disabled placeholder={placeholder} aria-label="Buscar material, ferramenta ou sala" readOnly />
      </div>
    );
  return (
    <div className="log-search">
      <Search size={16} aria-hidden="true" />
      <input
        id="log-search-input"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onQuery("");
          // Enter: vai direto para o primeiro resultado
          if (e.key === "Enter" && searchGroups[0]) onPickResult(searchGroups[0].kanban, searchGroups[0].slot, searchGroups[0].buildingId);
          else if (e.key === "Enter" && toolResults[0]) onPickTool(toolResults[0]);
          else if (e.key === "Enter" && pescadorResults[0]) onPickPescador(pescadorResults[0]);
          else if (e.key === "Enter" && roomResults[0]) onPickRoom(roomResults[0]);
        }}
        placeholder={placeholder}
        aria-label="Buscar material, ferramenta ou sala"
        autoComplete="off"
      />
      {query.trim().length > 1 && (
        <button
          className={"log-search-fav" + (fav ? " on" : "")}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onToggleFav(query)}
          aria-pressed={fav}
          aria-label={fav ? "Tirar dos favoritos" : "Favoritar esta busca"}
          title={fav ? "Tirar dos favoritos" : "Favoritar esta busca"}
        >
          <Star size={14} />
        </button>
      )}
      {query && (
        <button className="log-search-clear" onClick={() => onQuery("")} aria-label="Limpar busca">
          <X size={14} />
        </button>
      )}
      {!query.trim() && (favs.length > 0 || recent.length > 0) && (
        <div className="log-search-results log-search-memory">
          {favs.length > 0 && (
            <>
              <span className="log-eyebrow">Favoritos</span>
              <div className="log-chips">
                {favs.map((f) => (
                  <button key={f} className="log-chip" onMouseDown={(e) => e.preventDefault()} onClick={() => onQuery(f)}>
                    <Star size={12} className="log-chip-star" /> {f}
                  </button>
                ))}
              </div>
            </>
          )}
          {recent.length > 0 && <span className="log-eyebrow">Buscas recentes</span>}
          {recent.map((r) => (
            <button key={r} className="log-recent" onMouseDown={(e) => e.preventDefault()} onClick={() => onQuery(r)}>
              <Clock size={14} /> <span>{r}</span>
            </button>
          ))}
        </div>
      )}
      {query.trim() && (
        <div className="log-search-results">
          {(searchResults.length > 0 || (!toolResults.length && !pescadorResults.length && !roomResults.length)) && <SearchSummary results={searchResults} groups={searchGroups} />}
          {searchGroups.length ? (
            spreadByHangar(searchGroups, 10).map((g) => {
              const Icon = STATUS_ICON[g.stock.status] || Package;
              const status = STATUS[g.stock.status];
              return (
                <button
                  key={(g.buildingId || "") + "-" + g.kanban.id + "-" + g.code}
                  className={"tone-" + status.tone}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onPickResult(g.kanban, g.slot, g.buildingId)}
                >
                  <span className="log-result-icon">
                    <Icon size={15} />
                  </span>
                  <span>
                    <span className="log-result-head">
                      <b>
                        <span className="log-code">{g.buildingId ? g.buildingId + " · " + g.kanban.id : g.kanban.id}</span>
                        {g.code}
                      </b>
                      <span className="log-stock-badge">{status.label}</span>
                    </span>
                    <small>
                      {stockDetail(g)}
                      {g.areaName && <em className="log-result-area">{g.areaName}</em>}
                    </small>
                  </span>
                </button>
              );
            })
          ) : (
            !toolResults.length && !pescadorResults.length && !roomResults.length && <small className="log-empty">Nenhum material encontrado.</small>
          )}
          <ToolResults key={query} results={toolResults} onPick={onPickTool} />
          {pescadorResults.length > 0 && <span className="log-eyebrow">Pescador</span>}
          {pescadorResults.slice(0, 8).map((r) => (
            <button key={r.buildingId + "-" + r.pescador.id + "-" + r.box.id + "-" + r.cell.id} onMouseDown={(e) => e.preventDefault()} onClick={() => onPickPescador(r)}>
              <span className="log-result-icon">
                <Package size={15} />
              </span>
              <span>
                <span className="log-result-head">
                  <b>
                    <span className="log-code">{r.buildingId + " · " + r.pescador.id}</span>
                    {r.cell.code || r.cell.name}
                  </b>
                </span>
                <small>
                  {(r.cell.code && r.cell.name ? r.cell.name + " · " : "") + "Caixa " + r.box.id + " · " + r.cell.id}
                  {r.areaName && <em className="log-result-area">{r.areaName}</em>}
                </small>
              </span>
            </button>
          ))}
          {roomResults.length > 0 && <span className="log-eyebrow">Salas</span>}
          {roomResults.slice(0, 8).map((r) => (
            <button key={r.buildingId + "-" + r.room.id} onMouseDown={(e) => e.preventDefault()} onClick={() => onPickRoom(r)}>
              <span className="log-result-icon">
                <DoorOpen size={15} />
              </span>
              <span>
                <span className="log-result-head">
                  <b>
                    <span className="log-code">{r.buildingId + " · " + r.room.id}</span>
                    {r.room.name}
                  </b>
                </span>
                <small>{(ROOM_TYPES[r.room.type]?.label || "Sala") + " · " + (r.room.floor === 1 ? "andar de cima" : "térreo")}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Topo da busca: "MS21042 em 3 kanbans" + contagem por situação.
function SearchSummary({ results, groups }) {
  if (!results.length) return <span className="log-eyebrow">Sem resultados</span>;
  const codes = new Set(groups.map((g) => g.code));
  const counts = countStatus(groups);
  const hangars = new Set(groups.map((g) => g.buildingId).filter(Boolean)).size;
  const parts = [
    [counts.full + counts.ok, "com estoque", "green"],
    [counts.low, "acabando", "amber"],
    [counts.unknown, "sem informação", "gray"],
    [counts.out, "acabou", "red"],
  ].filter(([n]) => n);
  return (
    <div className="log-search-summary">
      <span className="log-eyebrow">
        {codes.size === 1 ? [...codes][0] + " em " + plural(groups.length, "kanban", "kanbans") : plural(groups.length, "resultado", "resultados")}
        {hangars > 1 && " · " + plural(hangars, "hangar", "hangares")}
      </span>
      <div>
        {parts.map(([n, label, tone]) => (
          <span key={label} className={"log-stock-badge tone-" + tone}>
            {n} {label}
          </span>
        ))}
      </div>
      {counts.unknown > 0 && <small>Onde está "sem informação", ninguém conferiu há mais de 30 dias: confira antes de ir.</small>}
    </div>
  );
}

// Ferramentas achadas (gavetas e furos de brocário): as 8 primeiras e, se houver mais, um botão
// para ver todas. A contagem fica no título ("Ferramentas · 24").
const TOOLS_SHOWN = 8;
function ToolResults({ results, onPick }) {
  const [all, setAll] = useState(false);
  if (!results.length) return null;
  const shown = all ? results : results.slice(0, TOOLS_SHOWN);
  return (
    <>
      <span className="log-eyebrow">Ferramentas{results.length > TOOLS_SHOWN ? " · " + results.length : ""}</span>
      {shown.map((r) => {
        const badge = toolBadge(r.tool);
        return (
          <button key={r.buildingId + "-" + r.cabinet.id + "-" + r.tool.id} className={"tone-" + badge.tone} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(r)}>
            <span className="log-result-icon">
              <Wrench size={15} />
            </span>
            <span>
              <span className="log-result-head">
                <b>
                  <span className="log-code">{r.buildingId + " · " + r.cabinet.id}</span>
                  {r.tool.code || r.tool.id}
                </b>
                <span className="log-stock-badge">{badge.label}</span>
              </span>
              <small>
                {(r.tool.name || r.tool.type) + (r.tool.bit ? " · furo " + r.drawer.id : " · " + areaName(r.drawer.id).toLowerCase())}
                {r.areaName && <em className="log-result-area">{r.areaName}</em>}
              </small>
            </span>
          </button>
        );
      })}
      {results.length > TOOLS_SHOWN && (
        <button type="button" className="log-search-more" onMouseDown={(e) => e.preventDefault()} onClick={() => setAll(!all)} aria-expanded={all}>
          {all ? "Mostrar menos" : "Mostrar todas (" + results.length + ")"}
        </button>
      )}
    </>
  );
}
