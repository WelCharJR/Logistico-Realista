import { useEffect, useState } from "react";
import { Boxes, Check, ChevronDown, ChevronRight, CircleCheck, CircleHelp, Grid3x3, Layers, Moon, Navigation, Package, Pencil, Plus, Ruler, Save, SlidersHorizontal, Sun, SunMoon, TriangleAlert, } from "lucide-react";
import SearchBox from "./SearchBox.jsx";
import ReplenishButton from "../replenish/ReplenishButton.jsx";
import FodButton from "../tools/FodButton.jsx";
import ToolboxButton from "../tools/ToolboxButton.jsx";
import CloudStatus from "./CloudStatus.jsx";
import SiteAddMenus from "../site/SiteAddMenus.jsx";
import FactoryMenu from "../site/FactoryMenu.jsx";
import { useDismiss } from "../common/useDismiss.js";
import AddMenu from "./AddMenu.jsx";

const DAY = {
  day: { icon: Sun, label: "Dia" },
  night: { icon: Moon, label: "Noite" },
  cycle: { icon: SunMoon, label: "Ciclo dia e noite" },
};

// Barra superior: marca e caminho, busca de material, mensagem de status, relógio e ações.
// mode "site" (pátio): caminho "Fábrica · N hangares" (hangarCount conta só os hangares, não os
// outros prédios), busca (na fábrica inteira) e os menus "+ Prédio" e "+ Terreno" (SiteAddMenus:
// onAddBuilding(type), onAddSurface(kind), onStartRoad()), antes deles o menu "Fábrica"
// (FactoryMenu: onRestoreDefault(), onExportBackup()).
// mode "hangar": caminho "Fábrica › H-01 Nome" (building = { id, name }); "Fábrica" chama onGoSite.
export default function TopBar({
  mode = "hangar",
  building = null,
  toolbox = null, // caixa de ferramentas (useToolbox)
  hangarCount = 1,
  onGoSite = () => {},
  onAddBuilding = () => {},
  onAddSurface = () => {},
  onStartRoad = () => {},
  onRestoreDefault = () => {},
  onExportBackup = () => {},
  query,
  onQuery,
  searchResults,
  searchGroups = [],
  onPickResult,
  viewOnly,
  onToggleViewOnly,
  showGrid,
  showStructure,
  dayMode = "day",
  onCycleDayMode = () => {},
  onToggleGrid,
  onToggleStructure,
  onAddKanban,
  onAddCabinet,
  onAddBoard,
  onAddBrocario,
  onAddPescador,
  onAddRoom,
  roomResults,
  onPickRoom,
  toolResults,
  pescadorResults,
  onPickPescador,
  onPickTool,
  onOpenInventory,
  onOpenHall,
  hallOpen,
  onOpenNav,
  navOpen,
  badge = { label: "Estoque ok", tone: "ok" },
  kpiPanel = null,
  helpOpen = false,
  onToggleHelp = () => {},
  recent = [],
  favs = [],
  onToggleFav = () => {},
  cloud = null, // { status, readOnly, account }: nuvem (estado, só ver, botão Entrar/Sair)
  theme = null, // { theme, toggle }: tema claro/escuro (useTheme)
}) {
  const site = mode === "site";
  const [kpiOpen, setKpiOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const kpiRef = useDismiss(kpiOpen, () => setKpiOpen(false));
  const viewRef = useDismiss(viewOpen, () => setViewOpen(false));
  const BadgeIcon = badge.tone === "ok" ? CircleCheck : TriangleAlert;
  const DayIcon = (DAY[dayMode] || DAY.day).icon;
  const viewItems = [
    { icon: Grid3x3, label: "Grade", on: showGrid, run: onToggleGrid },
    { icon: Layers, label: "Estrutura do galpão", on: showStructure, run: onToggleStructure },
    { icon: DayIcon, label: (DAY[dayMode] || DAY.day).label, hint: "clique para trocar", on: dayMode !== "day", run: onCycleDayMode },
    ...(theme ? [{ icon: Moon, label: "Tema escuro", on: theme.theme === "dark", run: theme.toggle }] : []),
    ...(viewOnly ? [] : [{ icon: Ruler, label: "Tamanho do hangar", on: hallOpen, run: () => (setViewOpen(false), onOpenHall()) }]),
  ];
  const themeBtn = theme && (
    <button className="log-icon-btn" onClick={theme.toggle} aria-label={theme.theme === "dark" ? "Tema claro" : "Tema escuro"} title={theme.theme === "dark" ? "Tema claro" : "Tema escuro"}>
      {theme.theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 20000);
    return () => clearInterval(id);
  }, []);
  const time = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  return (
    <header className="log-top">
      <div className="log-brand">
        <span className="log-logo" aria-hidden="true">
          <Boxes size={18} strokeWidth={2.4} />
        </span>
        <div>
          <b>Hangar Digital</b>
          {site ? (
            <small className="log-crumb">
              Fábrica · {hangarCount} {hangarCount === 1 ? "hangar" : "hangares"}
            </small>
          ) : (
            <nav className="log-crumb" aria-label="Caminho">
              <button onClick={onGoSite} title="Voltar ao pátio da fábrica">
                Fábrica
              </button>
              <ChevronRight size={12} aria-hidden="true" />
              {building && (
                <span className="log-crumb-here" aria-current="page">
                  <span className="log-code">{building.id}</span> <span className="log-crumb-name">{building.name || "Sem nome"}</span>
                </span>
              )}
            </nav>
          )}
        </div>
      </div>

      {onQuery ? (
        <SearchBox query={query} onQuery={onQuery} searchResults={searchResults} searchGroups={searchGroups} onPickResult={onPickResult} toolResults={toolResults} onPickTool={onPickTool} pescadorResults={pescadorResults} onPickPescador={onPickPescador} roomResults={roomResults} onPickRoom={onPickRoom} recent={recent} favs={favs} onToggleFav={onToggleFav} />
      ) : (
        <SearchBox query="" onQuery={() => {}} disabled placeholder="Entre num hangar para buscar" />
      )}

      {/* indicadores: um selo com a pior situação; clique abre os cards */}
      {!site && (
        <div className="log-pop-anchor" ref={kpiRef}>
          <button className={"log-badge tone-" + badge.tone + (kpiOpen ? " on" : "")} onClick={() => setKpiOpen((o) => !o)} aria-expanded={kpiOpen} title="Indicadores do hangar">
            <BadgeIcon size={15} /> <span>{badge.label}</span>
          </button>
          {kpiOpen && <div className="log-pop log-kpi-pop">{kpiPanel}</div>}
        </div>
      )}

      {cloud?.status ? (
        <CloudStatus sync={cloud.sync} />
      ) : (
        <div className="log-site log-saved" title={"Salvo neste navegador · " + time} role="status" aria-label={"Salvo neste navegador às " + time}>
          <Save size={15} aria-hidden="true" />
        </div>
      )}

      {site ? (
        <div className="log-actions">
          <FactoryMenu onRestoreDefault={cloud?.readOnly ? null : onRestoreDefault} onExportBackup={onExportBackup} />
          {!cloud?.readOnly && <SiteAddMenus onAddBuilding={onAddBuilding} onAddSurface={onAddSurface} onStartRoad={onStartRoad} />}
          <ReplenishButton />
          {themeBtn}
          {cloud?.account}
        </div>
      ) : (
        <div className="log-actions">
          <div className="log-pop-anchor" ref={viewRef}>
            <button className={"log-btn ghost log-view-btn" + (viewOpen ? " on" : "")} onClick={() => setViewOpen((o) => !o)} aria-expanded={viewOpen} title="Opções de visualização">
              <SlidersHorizontal size={16} /> <span>Visualização</span> <ChevronDown size={14} className="log-chev" />
            </button>
            {viewOpen && (
              <div className="log-pop log-menu" role="menu">
                {viewItems.map(({ icon: Icon, label, hint, on, run }) => (
                  <button key={label} role="menuitemcheckbox" aria-checked={!!on} className={on ? "on" : ""} onClick={run}>
                    <Icon size={16} />
                    <span>
                      {label}
                      {hint && <small>{hint}</small>}
                    </span>
                    {on && <Check size={15} className="log-menu-check" />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className={"log-icon-btn" + (helpOpen ? " on" : "")} onClick={onToggleHelp} aria-pressed={helpOpen} title="Como usar" aria-label="Como usar">
            <CircleHelp size={17} />
          </button>
          <button className={"log-btn ghost" + (navOpen ? " on" : "")} onClick={onOpenNav} aria-pressed={navOpen} title="Rota até o kanban mais perto (GPS)">
            <Navigation size={16} /> <span>Rota</span>
          </button>
          <button className="log-btn ghost" onClick={onOpenInventory} title="Materiais">
            <Package size={16} /> <span>Materiais</span>
          </button>
          <ReplenishButton />
          <FodButton />
          <ToolboxButton toolbox={toolbox} />
          {/* consulta é o padrão; quem edita liga aqui e o aparelho lembra (sem login de editor não aparece) */}
          {!cloud?.readOnly && (
            <button className={"log-btn ghost log-edit-btn" + (viewOnly ? "" : " on")} onClick={onToggleViewOnly} aria-pressed={!viewOnly} title={viewOnly ? "Editar o hangar" : "Sair do modo editar"}>
              <Pencil size={16} /> <span>Editar</span>
            </button>
          )}
          {!viewOnly && (
            <button className="log-btn primary" onClick={onAddKanban}>
              <Plus size={16} /> <span>Kanban</span>
            </button>
          )}
          {!viewOnly && <AddMenu onAddCabinet={onAddCabinet} onAddBoard={onAddBoard} onAddBrocario={onAddBrocario} onAddPescador={onAddPescador} onAddRoom={onAddRoom} />}
          {cloud?.account}
        </div>
      )}
    </header>
  );
}
