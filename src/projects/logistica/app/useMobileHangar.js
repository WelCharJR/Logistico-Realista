import { useRef, useState } from "react";
import { overviewFor, useHangarScene } from "../scene/hangar/useHangarScene.js";
import { useScreenPrefs } from "./useScreenPrefs.js";
import { useForcedViewOnly } from "./cloud/useForcedViewOnly.js";
import { useHangarCore } from "./useHangarCore.js";

// Hangar no celular: o mesmo estado e os mesmos hooks da tela do PC (busca, rota, gaveteiros,
// desenho, ações), com a cena em modo toque (touchInput) e sem o pátio em volta (mais leve).
// pickRef: caixa pedida noutro hangar (a busca troca de hangar e acha a caixa quando a cena abre).
// Devolve tudo que a tela do celular (MobileHangarScreen) e os hooks dela usam.
export function useMobileHangar({ store, setNotice, cloud, pickRef, pickTick = 0, onOtherHangar, onArrive }) {
  const canvas = useRef(null);
  const { layout, setLayout, factory } = store;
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
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [focusedSlotId, setFocusedSlotId] = useState(null);
  const overlayRef = useRef(false);
  overlayRef.current = !!inspectedKanban;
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
  const core = useHangarCore({
    store, setNotice, cloud, onArrive,
    screen: { selected, setSelected, viewOnly, focusRef, viewRef, resetView, inspectedKanban, setInspectedKanban, selectedSlotId, setSelectedSlotId, setFocusedSlotId },
    search: { onOtherHangar: (pick) => core.toolbox.leaving(() => onOtherHangar(pick)), active: true, pickRef, pickTick, arriveRef },
  });
  const toolbox = core.toolbox;
  const [boxBar, setBoxBar] = useState({ barPx: 0 }); // onde está a barra da caixa de ferramentas
  const { cab, bro, pes, rooms, onOpenDrawerRef, search, nav, actions, drawing, kanbanPositions, marksRef, openSlotRef, selectedRef, cartRef, sceneLayout } = core;

  const toggleViewOnly = () => {
    if (cloud?.readOnly && viewOnly) return false; // visitante: quem chama mostra o login
    const next = !viewOnly;
    viewOnlyRef.current = next;
    setViewOnly(next);
    if (next) drawing.chooseTool("select");
    return true;
  };
  useForcedViewOnly(Boolean(cloud?.readOnly), viewOnly, toggleViewOnly);

  useHangarScene({
    canvas, layout: sceneLayout, kanbanPositions, selectedId: selected, showStructure: prefs.showStructure, showGrid: prefs.showGrid, factory: null, activeId: store.activeId,
    active: true, openDrawer: cab.openDrawer, selectedToolId: cab.toolId, stampSlot: cab.stampSlot, openBox: pes.openBox, selectedCellId: pes.cellId, liftedHole: bro.liftHole, away: core.away, touch: true,
    toolbox: { ...toolbox, ...boxBar, onTap: toolbox.tapInBox },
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
    selectedSlotId, setSelectedSlotId, focusedSlotId, cab, bro, pes, rooms, onOpenDrawerRef, search, nav, actions, drawing, refs, focusRef, prefs, setNotice, toolbox, setBoxBar,
  };
}
