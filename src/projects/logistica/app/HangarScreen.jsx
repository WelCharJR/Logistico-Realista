import { useEffect, useRef, useState } from "react";
import { overviewFor, useHangarScene } from "../scene/hangar/useHangarScene.js";
import { DAY_MODES } from "../scene/core/dayNight.js";
import { sanitizeHall } from "../domain/hangar/hallSize.js";
import { alertBadge, stockAlertsCached } from "../domain/stock/stock.js";
import AreaPresetCard from "../ui/hangar/AreaPresetCard.jsx";
import NavCard from "../ui/hangar/NavCard.jsx";
import HallSizeCard from "../ui/hangar/HallSizeCard.jsx";
import TopBar from "../ui/shell/TopBar.jsx";
import ScenePanel from "../ui/shell/ScenePanel.jsx";
import KanbanModal from "../ui/hangar/KanbanModal.jsx";
import Leaving from "../ui/common/Leaving.jsx";
import KpiCards from "../ui/shell/KpiCards.jsx";
import { useForcedViewOnly } from "./cloud/useForcedViewOnly.js";
import { rememberEdit, storedEdit } from "./editMode.js";
import InventoryDrawer from "../ui/inventory/InventoryDrawer.jsx";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts.js";
import { useScreenPrefs } from "./useScreenPrefs.js";
import HangarCards from "./HangarCards.jsx";
import { useHangarCore } from "./useHangarCore.js";
import { hangarsOf } from "../domain/factory/buildingTypes.js";
import ToolboxBar from "../ui/tools/ToolboxBar.jsx";

// Tela do hangar: estado da tela, ligação dos hooks (app/use*.js) com a cena 3D e os cards.
// store: o que vem de useLayoutStore (o hangar ativo); notice/setNotice: a mensagem da barra de cima.
// active: false = escondida no pátio (cache do último hangar); flying: voo de entrada/saída;
// onLeave/onEnterOther/arriveRef/doorRef: o voo (useHangarTransition); onGoToBox/pickRef: caixa
// noutro hangar (busca, gaveta) e a caixa pedida antes de entrar neste (useMaterialSearch).
export default function HangarScreen({ store, setNotice, devToggle = null, active = true, flying = false, onLeave, onEnterOther, onGoToBox, pickRef, pickTick = 0, arriveRef, doorRef, cloud = null, theme = null }) {
  const canvas = useRef(null);
  const { layout, setLayout, stepHistory, canUndo, canRedo, factory } = store;
  const [selected, setSelected] = useState(null);
  const [viewOnly, setViewOnly] = useState(() => !storedEdit());
  const viewOnlyRef = useRef(viewOnly);
  const zoomRef = useRef(() => {});
  const focusRef = useRef(() => {});
  const viewRef = useRef(null);
  const [inspectedKanban, setInspectedKanban] = useState(null);
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [focusedSlotId, setFocusedSlotId] = useState(null);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  // Gaveta de materiais ou janela do kanban abertas: a cena fica congelada atrás (desfocada),
  // sem redesenhar a cada quadro, para digitar sem travar.
  const overlayRef = useRef(false);
  overlayRef.current = inventoryOpen || !!inspectedKanban;
  const [hallOpen, setHallOpen] = useState(false);
  const resetView = () => {
    const view = overviewFor(layout.hall);
    focusRef.current(view.x, view.z, view.radius, view.angle);
  };
  const applyHall = (size) => {
    // passo do histórico do pátio (o tamanho também decide a colisão com os outros prédios)
    if (!store.resizeActive(sanitizeHall(size))) return setNotice("Não cabe aqui: precisa de 6 m livres em volta.");
    viewRef.current = { reset: true }; // a cena é recriada já enquadrando o novo tamanho
    setHallOpen(false);
    const s = sanitizeHall(size);
    setNotice(`Hangar redimensionado para ${s.width} × ${s.depth} m, ${s.height.toLocaleString("pt-BR")} m de altura (Ctrl+Z no pátio desfaz).`);
  };
  const { dayMode, setDayMode, dayModeRef, helpOpen, setHelpOpen, closeHelp, listOpen, setListOpen, showStructure, setShowStructure, showGrid, setShowGrid, layerRefs, toggleLayer } = useScreenPrefs();
  const core = useHangarCore({
    store, setNotice, cloud, setHallOpen, setInventoryOpen,
    screen: { selected, setSelected, viewOnly, focusRef, viewRef, resetView, inspectedKanban, setInspectedKanban, selectedSlotId, setSelectedSlotId, setFocusedSlotId },
    search: { onOtherHangar: (pick) => !flying && toolbox.leaving(() => onGoToBox?.(pick)), active, pickRef, pickTick, arriveRef },
  });
  const toolbox = core.toolbox;
  const [boxBar, setBoxBar] = useState({ barPx: 0 }); // onde está a barra da caixa de ferramentas
  const { cab, bro, pes, rooms, goToRoom, onOpenDrawerRef, kanbanPositions, marksRef, openSlotRef, selectedRef, cartRef, sceneLayout, drawing } = core;
  const addRoom = (type = "generica") => {
    const r = rooms.add(type);
    if (r) goToRoom(r.layout, r.id);
  };
  const { toolResults, pickTool, pescadorResults, pickPescador, roomResults, pickRoom, query, changeQuery, searchResults, searchGroups, xrayRef, searchMemory, toggleFav, pickResult, pickFromList } = core.search;
  const { navRef, navOpen, setNavOpen, openNav, closeNav, locating, me, picking, setPicking, ranked, destination, setDestId, steps, walk, setWalk, walked, startWalk } = core.nav;
  const { grid, stockByKanban, skipped, targetArea, navTerm } = core.nav;
  const { addKanban, rotateKanban, renameKanban, openKanban, closeKanban, updateSlot, addItem, removeItem } = core.actions;
  const { exportBackup, importBackup, addDemoAreas, applyDemoContents, applyDemoStock } = core.actions;
  const { tool, setTool, toolRef, pathType, pathTypeRef, draft, setDraft, draftRef, cursorWorld, setCursorWorld, cursorScreen, setCursorScreen } = drawing;
  const { snapToGrid, snapRef, clearPreviewRef, areaPreset, setAreaPreset, presetRef, timelapse, timelapseRef } = drawing;
  const { chooseTool, choosePathType, finishDrawing, cancelDrawing, rotatePreset, rotateAreaBy, moveArea, poseBy, rotateStationBy, fitArea, updateArea } = drawing;
  const { removeSelected, setPathWidth, toggleSnap, startTimelapse, stopTimelapse } = drawing;

  // Duplo clique noutro prédio do pátio (visto de dentro do hangar): voa para dentro dele.
  // Com a ferramenta de área ou caminho, o duplo clique é desenho: não troca de hangar (perderia o rascunho).
  // Casca de um prédio que não é hangar: não faz nada (hop recusa).
  const onEnterOtherRef = useRef(null);
  onEnterOtherRef.current = (id, view) => {
    if (flying || toolRef.current !== "select") return;
    if (id === store.activeId || !hangarsOf(factory).some((b) => b.id === id)) return; // prédio que não é hangar: nada muda
    toolbox.leaving(() => onEnterOther?.(id, view) && setSelected(null));
  };
  useHangarScene({
    canvas, layout: sceneLayout, kanbanPositions, selectedId: selected, showStructure, showGrid, factory, activeId: store.activeId, active, openDrawer: cab.openDrawer, selectedToolId: cab.toolId, stampSlot: cab.stampSlot, openBox: pes.openBox, selectedCellId: pes.cellId, liftedHole: bro.liftHole, away: core.away, toolbox: { ...toolbox, ...boxBar, onTap: toolbox.tapInBox },
    refs: {
      toolRef, draftRef, pathTypeRef, snapRef, layerRefs, clearPreviewRef, zoomRef, focusRef, viewRef, viewOnlyRef,
      marksRef, openSlotRef, navRef, selectedRef, presetRef, dayModeRef, timelapseRef, xrayRef, overlayRef, onEnterOtherRef, arriveRef, doorRef, onOpenDrawerRef, onPlaceToolRef: cab.onPlaceToolRef, cartRef, stationOpsRef: drawing.stationOpsRef,
    },
    setters: { setLayout, setSelected, setSelectedSlotId, setNotice, setDraft, setCursorWorld, setCursorScreen },
  });

  const inspected = layout.kanbans.find((k) => k.id === inspectedKanban);
  const toggleViewOnly = () => {
    if (cloud?.readOnly && viewOnly) return setNotice("Só visualização: entre com um e-mail de editor para editar.");
    const next = !viewOnly;
    viewOnlyRef.current = next;
    setViewOnly(next);
    if (!cloud?.readOnly) rememberEdit(!next); // a nuvem forçando a consulta não muda a escolha
    if (next) {
      toolRef.current = "select";
      setTool("select");
      draftRef.current = [];
      setDraft([]);
      setCursorWorld(null);
      setCursorScreen(null);
      clearPreviewRef.current();
    }
  };

  useForcedViewOnly(Boolean(cloud?.readOnly), viewOnly, toggleViewOnly);
  useKeyboardShortcuts({ enabled: active && !flying, layout, setLayout, setNotice, viewOnly, tool, selected, areaPreset, rotatePreset, rotateAreaBy, moveArea, poseBy, rotateStationBy, rotateKanban, stepHistory });
  useEffect(() => {
    if (focusedSlotId) document.getElementById("slot-" + focusedSlotId)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focusedSlotId, inspectedKanban]);
  const detail = { onRenameKanban: renameKanban, onRotateKanban: rotateKanban, onPathWidth: setPathWidth, onUpdateArea: updateArea, onRotateArea: rotateAreaBy, onFitArea: fitArea,
    onRouteToArea: (id) => openNav(id), timelapse, onTimelapse: startTimelapse, onStopTimelapse: stopTimelapse, onRemove: removeSelected, showHelp: helpOpen, onCloseHelp: closeHelp, stations: { add: drawing.addStation, update: drawing.updateStation, rotate: rotateStationBy, pick: setSelected } };
  const cards = <HangarCards {...{ layout, selected, viewOnly, selectedSlotId, setSelected, cab, bro, pes, rooms, hideList: toolbox.view !== "fechada", listOpen, setListOpen, pickFromList, openKanban, detail }} />;
  const navCard = navOpen && (
    <NavCard
      locating={locating}
      me={me}
      picking={picking}
      ranked={ranked}
      destination={destination}
      steps={steps}
      walking={!!walk}
      walked={walked}
      searchTerm={navTerm}
      hasRoads={grid.hasRoads}
      stockOf={(id) => stockByKanban.get(id)}
      skipped={skipped}
      kanbanName={(id) => (layout.kanbans.find((k) => k.id === id) || layout.areas.find((a) => a.id === id))?.name || ""}
      title={targetArea ? "Rota até a estação" : null}
      onPickPosition={() => setPicking((p) => !p)}
      onChooseDestination={(id) => setDestId(id)}
      onStart={startWalk}
      onStop={() => setWalk(null)}
      onClose={closeNav}
    />
  );
  return (
    <div className={"log-app" + (viewOnly ? " log-view-only" : "") + (flying ? " log-flying" : "")} style={active ? undefined : { display: "none" }} inert={flying ? "" : undefined}>
      <TopBar cloud={cloud /* { status, readOnly, account, confirmShared }: nuvem; readOnly = modo visualização */} theme={theme}
        building={factory.buildings.find((b) => b.id === store.activeId)}
        onGoSite={() => toolbox.leaving(onLeave || (() => store.setMode("site")))}
        toolbox={toolbox}
        query={query}
        onQuery={changeQuery}
        searchResults={searchResults}
        searchGroups={searchGroups}
        onPickResult={pickResult}
        recent={searchMemory.recent}
        favs={searchMemory.favs}
        onToggleFav={toggleFav}
        viewOnly={viewOnly}
        onToggleViewOnly={toggleViewOnly}
        showGrid={showGrid}
        showStructure={showStructure}
        onToggleGrid={() => toggleLayer("grid", setShowGrid, showGrid)}
        onToggleStructure={() => toggleLayer("structure", setShowStructure, showStructure)}
        dayMode={dayMode}
        onCycleDayMode={() => setDayMode((m) => DAY_MODES[(DAY_MODES.indexOf(m) + 1) % DAY_MODES.length])}
        onAddKanban={addKanban} onAddCabinet={() => cab.add()} onAddBoard={() => cab.add("quadro")} onAddBrocario={bro.add} onAddPescador={pes.add} onAddRoom={addRoom} toolResults={toolResults} onPickTool={pickTool} pescadorResults={pescadorResults} onPickPescador={pickPescador} roomResults={roomResults} onPickRoom={pickRoom}
        onOpenInventory={() => setInventoryOpen(true)}
        onOpenHall={() => {
          setHallOpen((open) => !open);
          setNavOpen(false);
        }}
        hallOpen={hallOpen}
        onOpenNav={() => (navOpen ? closeNav() : openNav())}
        navOpen={navOpen}
        badge={alertBadge(stockAlertsCached(layout.kanbans))}
        kpiPanel={<KpiCards layout={layout} panel />}
        helpOpen={helpOpen}
        onToggleHelp={() => (helpOpen ? closeHelp() : setHelpOpen(true))}
      />
      <ScenePanel
        canvasRef={canvas}
        viewOnly={viewOnly}
        tool={tool}
        pathType={pathType}
        snapToGrid={snapToGrid}
        draft={draft}
        cursorWorld={cursorWorld}
        cursorScreen={cursorScreen}
        onChooseTool={chooseTool}
        onChoosePathType={choosePathType}
        onToggleSnap={toggleSnap}
        onFinish={finishDrawing}
        onCancel={cancelDrawing}
        onResetView={() => resetView()}
        showKeyHelp={!viewOnly && !!selected && tool === "select"}
        onUndo={() => stepHistory(-1)}
        onRedo={() => stepHistory(1)}
        canUndo={canUndo}
        canRedo={canRedo}
      />
      <div className="log-cards">{cards}</div>
      {navCard}
      <ToolboxBar toolbox={toolbox} onPlace={setBoxBar} />
      {tool === "area" && !viewOnly && (
        <AreaPresetCard
          preset={areaPreset}
          onChoose={(next) => {
            setAreaPreset(next ? { angle: areaPreset?.angle || 0, ...next } : null);
            draftRef.current = [];
            setDraft([]);
            clearPreviewRef.current();
          }}
          onRotate={rotatePreset}
          onClose={() => chooseTool("select")}
          points={draft.length}
          onFinish={finishDrawing}
          onCancel={() => {
            draftRef.current = [];
            setDraft([]);
            clearPreviewRef.current();
          }}
        />
      )}
      {hallOpen && !viewOnly && <HallSizeCard layout={layout} onApply={applyHall} onClose={() => setHallOpen(false)} />}
      <Leaving value={inventoryOpen}>{() => (
        <InventoryDrawer
          layout={layout}
          factory={factory}
          activeId={store.activeId}
          viewOnly={viewOnly}
          onClose={() => setInventoryOpen(false)}
          onAddItem={addItem}
          onRemoveItem={removeItem}
          onExportBackup={exportBackup}
          onImportBackup={importBackup}
          onDemoAreas={addDemoAreas}
          onDemoContents={applyDemoContents}
          onDemoStock={applyDemoStock}
          onOpenKanban={(id, slotId, buildingId = store.activeId) => {
            setInventoryOpen(false);
            if (buildingId !== store.activeId) return toolbox.leaving(() => onGoToBox?.({ buildingId, kanbanId: id, slotId }));
            openKanban(id, slotId);
          }}
        />
      )}</Leaving>
      <Leaving value={inspected}>{(inspected) => (
        <KanbanModal
          inspected={inspected}
          viewOnly={viewOnly}
          selectedSlotId={selectedSlotId}
          focusedSlotId={focusedSlotId}
          onClose={closeKanban}
          onSelectSlot={setSelectedSlotId}
          onUpdateSlot={updateSlot}
        />
      )}</Leaving>
      {devToggle}
    </div>
  );
}
