import { useRef, useState } from "react";
import { overviewFor, useHangarScene } from "../scene/hangar/useHangarScene.js";
import { useCabinet } from "./useCabinet.js";
import { useBrocario } from "./useBrocario.js";
import { useOpenDispatch, usePescador } from "./usePescador.js";
import { useRooms } from "./useRooms.js";
import { focusView } from "../domain/mobile/focus.js";
import { useMaterialSearch } from "./useMaterialSearch.js";
import { useHangarNav } from "./useHangarNav.js";
import { useHangarActions } from "./useHangarActions.js";
import { useDrawingTools } from "./useDrawingTools.js";
import { useScreenPrefs } from "./useScreenPrefs.js";
import { useForcedViewOnly } from "./cloud/useForcedViewOnly.js";
import { useReplenishCtx } from "../ui/replenish/replenishContext.js";
import { cartState } from "./replenish/cartView.js";
import { useSceneLayout } from "./tools/useSceneLayout.js";

// Hangar no celular: o mesmo estado e os mesmos hooks da tela do PC (busca, rota, gaveteiros,
// desenho, ações), com a cena em modo toque (touchInput) e sem o pátio em volta (mais leve).
// pickRef: caixa pedida noutro hangar (a busca troca de hangar e acha a caixa quando a cena abre).
// Devolve tudo que a tela do celular (MobileHangarScreen) e os hooks dela usam.
export function useMobileHangar({ store, setNotice, cloud, pickRef, pickTick = 0, onOtherHangar, onArrive }) {
  const canvas = useRef(null);
  const { layout, setLayout, factory, replaceFactory } = store;
  const [selected, setSelected] = useState(null);
  // celular abre em Ver: ninguém mexe sem querer andando pelo hangar
  const [viewOnly, setViewOnly] = useState(true);
  const viewOnlyRef = useRef(true);
  const zoomRef = useRef(() => {});
  const focusRef = useRef(() => {});
  const viewRef = useRef(null);
  // chegada: o primeiro quadro da cena chama arrive({}) — voa para a vista padrão ou atende a
  // caixa pedida pela busca (useMaterialSearch põe onArrive aqui), já com a câmera pronta
  const arriveRef = useRef({});
  const [inspectedKanban, setInspectedKanban] = useState(null);
  const openKanbanRef = useRef(null); // a busca abre a janela do kanban (ações vêm depois dela)
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [focusedSlotId, setFocusedSlotId] = useState(null);
  const overlayRef = useRef(false);
  overlayRef.current = !!inspectedKanban;
  const marksRef = useRef(new Set());
  const openSlotRef = useRef(null);
  const selectedRef = useRef(null);
  const refs = {
    touchRef: useRef({ mode: "camera" }),
    screenOfRef: useRef(null),
    rigRef: useRef(null),
    insetFnRef: useRef(() => {}),
    insetRef: useRef(0),
    movePreviewRef: useRef(null),
    tapMoveRef: useRef({}),
    drawRef: useRef(null),
    cameraAngleRef: useRef(() => 0.63),
  };
  const prefs = useScreenPrefs();
  const resetView = () => {
    const view = overviewFor(layout.hall);
    focusRef.current(view.x, view.z, view.radius, view.angle);
  };
  const cab = useCabinet({ layout, setLayout, viewOnly, selected, setSelected, setNotice, buildingId: store.activeId });
  const bro = useBrocario({ layout, setLayout, viewOnly, selected, setSelected, setNotice });
  const pes = usePescador({ layout, setLayout, viewOnly, selected, setSelected, setNotice });
  const rooms = useRooms({ layout, setLayout, viewOnly, selected, setSelected, setNotice });
  const onOpenDrawerRef = useOpenDispatch(layout, cab, pes); // gaveta ou caixa tocada no 3D
  const search = useMaterialSearch({
    factory, activeId: store.activeId, onOtherHangar, active: true, pickRef, pickTick, openKanbanRef, arriveRef,
    layout, setSelected, setSelectedSlotId, setFocusedSlotId, setNotice, focusRef, openSlotRef, onToolHere: cab.openTool, onPescadorHere: pes.openCell, onBitHere: bro.showHole,
    onRoomHere: ({ roomId }) => {
      setSelected(roomId);
      const v = focusView(layout, roomId);
      if (v) focusRef.current(v.x, v.z, v.radius, v.angle, v.y);
    },
  });
  selectedRef.current = selected;
  marksRef.current = new Set([selected, ...search.localResults.map((r) => r.kanban.id)].filter((id) => layout.kanbans.some((k) => k.id === id)));
  const kanbanPositions = layout.kanbans.map(({ id, x, z, rotation }) => id + ":" + x + ":" + z + ":" + (rotation || 0)).join("|");
  const nav = useHangarNav({ layout, kanbanPositions, query: search.query, searchGroups: search.localGroups, pickResult: search.pickResult, setSelected, setHallOpen: () => {}, setNotice, focusRef, onArrive });
  const actions = useHangarActions({
    layout, setLayout, factory, replaceFactory, setNotice, viewOnly, confirmShared: cloud?.confirmShared, setSelected, inspectedKanban, setInspectedKanban,
    selectedSlotId, setSelectedSlotId, setFocusedSlotId, setInventoryOpen: () => {}, focusRef, viewRef, resetView,
  });
  openKanbanRef.current = actions.openKanban;
  const drawing = useDrawingTools({ layout, setLayout, setNotice, viewOnly, selected, setSelected, focusRef });

  const toggleViewOnly = () => {
    if (cloud?.readOnly && viewOnly) return false; // visitante: quem chama mostra o login
    const next = !viewOnly;
    viewOnlyRef.current = next;
    setViewOnly(next);
    if (next) drawing.chooseTool("select");
    return true;
  };
  useForcedViewOnly(Boolean(cloud?.readOnly), viewOnly, toggleViewOnly);

  const rep = useReplenishCtx(); // fila de reposição: caixas de pescador fora do lugar
  const cartRef = useRef(null);
  cartRef.current = cartState(rep, store.activeId, Date.now()); // carrinho no 3D (muda a cada minuto)
  const sceneLayout = useSceneLayout(layout, store.activeId); // retiradas: "Falta" na gaveta
  useHangarScene({
    canvas, layout: sceneLayout, kanbanPositions, selectedId: selected, showStructure: prefs.showStructure, showGrid: prefs.showGrid, factory: null, activeId: store.activeId,
    active: true, openDrawer: cab.openDrawer, selectedToolId: cab.toolId, stampSlot: cab.stampSlot, openBox: pes.openBox, selectedCellId: pes.cellId, liftedHole: bro.liftHole, away: rep?.available ? rep.outFor(store.activeId) : undefined, touch: true,
    refs: {
      toolRef: drawing.toolRef, draftRef: drawing.draftRef, pathTypeRef: drawing.pathTypeRef, snapRef: drawing.snapRef, layerRefs: prefs.layerRefs,
      clearPreviewRef: drawing.clearPreviewRef, zoomRef, focusRef, viewRef, viewOnlyRef, marksRef, openSlotRef, navRef: nav.navRef, selectedRef,
      presetRef: drawing.presetRef, dayModeRef: prefs.dayModeRef, timelapseRef: drawing.timelapseRef, xrayRef: search.xrayRef, overlayRef,
      arriveRef, onOpenDrawerRef, onPlaceToolRef: cab.onPlaceToolRef, cartRef, ...refs,
    },
    setters: { setLayout, setSelected, setSelectedSlotId, setNotice, setDraft: drawing.setDraft, setCursorWorld: drawing.setCursorWorld, setCursorScreen: drawing.setCursorScreen },
  });

  return {
    canvas, layout, setLayout, factory, selected, setSelected, viewOnly, toggleViewOnly, inspectedKanban, setInspectedKanban,
    selectedSlotId, setSelectedSlotId, focusedSlotId, cab, bro, pes, rooms, onOpenDrawerRef, search, nav, actions, drawing, refs, focusRef, prefs, setNotice,
  };
}
