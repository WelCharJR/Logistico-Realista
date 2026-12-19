import { useRef } from "react";
import { useCabinet } from "./useCabinet.js";
import { useBrocario } from "./useBrocario.js";
import { useOpenDispatch, usePescador } from "./usePescador.js";
import { useRooms } from "./useRooms.js";
import { focusView } from "../domain/mobile/focus.js";
import { useMaterialSearch } from "./useMaterialSearch.js";
import { useHangarNav } from "./useHangarNav.js";
import { useHangarActions } from "./useHangarActions.js";
import { useDrawingTools } from "./useDrawingTools.js";
import { useReplenishCtx } from "../ui/replenish/replenishContext.js";
import { cartState } from "./replenish/cartView.js";
import { useSceneLayout } from "./tools/useSceneLayout.js";
import { useToolbox } from "./tools/useToolbox.js";

// O miolo do hangar, igual no PC (HangarScreen) e no celular (useMobileHangar): móveis, salas,
// busca, rota, ações, desenho, carrinho e o que a cena 3D precisa saber (marcas, posições).
// A tela decide só o que é dela: modo ver/editar, janelas, cards e a ligação com a cena.
// screen: estado da tela (selected, viewOnly, janela do kanban…); search: { onOtherHangar, active,
// pickRef, pickTick, arriveRef }; onArrive/setHallOpen/setInventoryOpen: o que só uma tela tem.
export function useHangarCore({ store, setNotice, cloud, screen, search: searchOpts, onArrive, setHallOpen = () => {}, setInventoryOpen = () => {} }) {
  const { layout, setLayout, factory, replaceFactory } = store;
  const { selected, setSelected, viewOnly, focusRef, viewRef, resetView } = screen;
  const { inspectedKanban, setInspectedKanban, selectedSlotId, setSelectedSlotId, setFocusedSlotId } = screen;
  const openKanbanRef = useRef(null); // a busca abre a janela do kanban (ações vêm depois dela)
  const marksRef = useRef(new Set());
  const openSlotRef = useRef(null); // caixa pedida pela busca; a cena atende no próximo quadro
  const selectedRef = useRef(null); // kanban selecionado: a cena nunca esmaece essa estante
  const toolbox = useToolbox({ layout, buildingId: store.activeId, viewOnly, setNotice, loaded: !cloud || cloud.loaded }); // caixa de ferramentas
  const cab = useCabinet({ layout, setLayout, viewOnly, selected, setSelected, setNotice, buildingId: store.activeId, toolbox });
  const bro = useBrocario({ layout, setLayout, viewOnly, selected, setSelected, setNotice });
  const pes = usePescador({ layout, setLayout, viewOnly, selected, setSelected, setNotice });
  const rooms = useRooms({ layout, setLayout, viewOnly, selected, setSelected, setNotice });
  const goToRoom = (lay, id) => {
    const v = focusView(lay, id);
    if (v) focusRef.current(v.x, v.z, v.radius, v.angle, v.y);
  };
  const onOpenDrawerRef = useOpenDispatch(layout, cab, pes); // gaveta ou caixa clicada/tocada no 3D
  const search = useMaterialSearch({
    factory, activeId: store.activeId, ...searchOpts, openKanbanRef,
    layout, setSelected, setSelectedSlotId, setFocusedSlotId, setNotice, focusRef, openSlotRef, onToolHere: cab.openTool, onPescadorHere: pes.openCell, onBitHere: bro.showHole,
    onRoomHere: ({ roomId }) => (setSelected(roomId), goToRoom(layout, roomId)),
  });
  // Pinos no 3D: kanban selecionado + kanbans com resultado da busca neste hangar.
  selectedRef.current = selected;
  marksRef.current = new Set([selected, ...search.localResults.map((r) => r.kanban.id)].filter((id) => layout.kanbans.some((k) => k.id === id)));
  const kanbanPositions = layout.kanbans.map(({ id, x, z, rotation }) => id + ":" + x + ":" + z + ":" + (rotation || 0)).join("|");
  const nav = useHangarNav({ layout, kanbanPositions, query: search.query, searchGroups: search.localGroups, pickResult: search.pickResult, setSelected, setHallOpen, setNotice, focusRef, onArrive });
  const actions = useHangarActions({
    layout, setLayout, factory, replaceFactory, setNotice, viewOnly, confirmShared: cloud?.confirmShared, setSelected, inspectedKanban, setInspectedKanban,
    selectedSlotId, setSelectedSlotId, setFocusedSlotId, setInventoryOpen, focusRef, viewRef, resetView,
  });
  openKanbanRef.current = actions.openKanban;
  const drawing = useDrawingTools({ layout, setLayout, setNotice, viewOnly, selected, setSelected, focusRef });
  const rep = useReplenishCtx(); // fila de reposição: caixas de pescador fora do lugar
  const cartRef = useRef(null);
  cartRef.current = cartState(rep, store.activeId, Date.now()); // carrinho no 3D (muda a cada minuto)
  const sceneLayout = useSceneLayout(layout, store.activeId); // retiradas: "Falta" na gaveta
  const away = rep?.available ? rep.outFor(store.activeId) : undefined;
  return { toolbox, cab, bro, pes, rooms, goToRoom, onOpenDrawerRef, search, nav, actions, drawing, kanbanPositions, marksRef, openSlotRef, selectedRef, cartRef, sceneLayout, away };
}
