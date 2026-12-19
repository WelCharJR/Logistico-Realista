import { disposeBitCache } from "./buildBit.js";
import { useEffect, useRef } from "react";
import { createCabinetLayer } from "./cabinetLayer.js";
import { createBrocarioLayer } from "./brocarioLayer.js";
import { createBrocarioControl } from "./brocarioControl.js";
import { createBitLift } from "./bitLift.js";
import { createDrawerControl } from "./drawerControl.js";
import { createPescadorLayer } from "./pescadorLayer.js";
import { createPescadorControl } from "./pescadorControl.js";
import { createRoomLayer } from "./roomLayer.js";
import { createPickupLayer } from "./pickupLayer.js";
import { createToolboxControl } from "../toolbox/toolboxControl.js";
import { sharedToolModels } from "../tools/toolModels.js";
import { propsKeepOut, signHeight } from "../../domain/rooms/roomPlacement.js";

// Móveis com gavetas/caixas do hangar (gaveteiros e armários pescador): camadas na cena, a gaveta
// ou caixa aberta e a sincronização com o estado do app, fora de useHangarScene.
//   createFurniture(stage, ...) monta tudo quando a cena é criada;
//   useFurnitureSync(...) mantém a cena igual ao layout e ao que está aberto.

const NO_AWAY = new Map();

export function createFurniture(stage, { rig, controls, layoutRef, focusRef, refs }) {
  const { state } = stage;
  const cabinets = createCabinetLayer(stage);
  cabinets.sync(layoutRef.current.cabinets);
  const brocarios = createBrocarioLayer(stage);
  brocarios.sync(layoutRef.current.brocarios);
  const brocario = createBrocarioControl(stage, { focusRef, rig }); // a tampa abre e a câmera chega perto no brocário selecionado
  const lift = createBitLift(stage, { canHover: () => !controls.down }); // a broca sob o mouse (ou escolhida no cartão) sobe um pouco
  lift.select(refs.selectedIdRef?.current, refs.liftedHoleRef?.current);
  stage.stampSlot = refs.stampSlotRef?.current ?? null; // a gaveta e o quadro marcam essa posição da caixa de estampos
  const pescadores = createPescadorLayer(stage);
  pescadores.sync(layoutRef.current.pescadores);
  const pickup = createPickupLayer(stage);
  const syncAway = (layout, away) => {
    pescadores.setAway(away);
    pickup.sync(layout.areas, layout.pescadores, away);
  };
  syncAway(layoutRef.current, refs.awayRef.current);
  const rooms = createRoomLayer(stage);
  rooms.sync(layoutRef.current.rooms, { bounds: stage.bounds });
  const drawer = createDrawerControl(stage, { focusRef, rig, layoutRef });
  const pescador = createPescadorControl(stage, { focusRef, rig, layoutRef });
  if (refs.openRef.current) {
    drawer.sync(refs.openRef.current); // cena refeita com uma gaveta aberta
    drawer.highlight(refs.selectedToolRef.current);
  }
  if (refs.openBoxRef.current) {
    pescador.sync(refs.openBoxRef.current);
    pescador.highlight(refs.cellRef.current);
  }
  brocario.sync(refs.selectedIdRef?.current ?? null); // cena refeita com um brocário selecionado
  // caixa de ferramentas no carrinho, ao lado do gaveteiro aberto ou escolhido (toolboxRef: o que o app quer mostrar nela)
  const inUse = () => refs.openRef.current?.cabinetId ?? (stage.cabinetMeshes.has(refs.selectedIdRef?.current) ? refs.selectedIdRef.current : null);
  const toolbox = createToolboxControl(stage, { models: sharedToolModels(), onTap: (key) => refs.toolboxRef?.current?.onTap?.(key), onDrawer: (i) => refs.toolboxRef?.current?.onDrawer?.(i), setInset: (px) => stage.setBoxInset?.(px), refit: rig.refit, layoutRef, cabinetOf: inUse, lookAt: rig.view });
  if (refs.toolboxRef?.current) toolbox.sync(refs.toolboxRef.current);
  const skipOf = (kind) => (controls.dragKind === kind ? controls.dragging : state.tapMoving);
  return {
    drawer,
    pescador,
    // o que a entrada e o laço usam: hover/pick das ferramentas e a animação das duas
    // (hover: a entrada chama a cada movimento do mouse, com o raio já mirado)
    input: {
      ...drawer,
      hover: (tool) => (drawer.hover(tool), lift.hover(stage.raycaster)),
      update: (dt) => (drawer.update(dt), pescador.update(dt), brocarios.follow(skipOf("brocario")), brocario.update(dt), lift.update(dt), toolbox.update(dt)),
      render: (renderer) => toolbox.render(renderer),
    },
    lift,
    toolbox,
    setStampSlot: (slot) => (stage.stampSlot = slot),
    syncCabinets: (list) => cabinets.sync(list, { skip: skipOf("cabinet") }),
    syncBrocarios: (list) => brocarios.sync(list, { skip: skipOf("brocario") }),
    brocario,
    syncPescadores: (list) => pescadores.sync(list, { skip: skipOf("pescador") }),
    // fila de reposição: caixas fora dos armários e a pilha no ponto de recolha
    syncAway,
    // salas mudaram: refaz só elas; enfeites e letreiro desviam do lugar novo
    syncRooms: (layout) => {
      rooms.sync(layout.rooms, { bounds: stage.bounds, skip: skipOf("room") });
      stage.props?.relayout(propsKeepOut(layout, stage.bounds));
      stage.hall.setSign(signHeight(layout.rooms, stage.bounds));
    },
    dispose() {
      toolbox.dispose();
      drawer.dispose();
      pescador.dispose();
      cabinets.dispose();
      brocario.dispose();
      lift.dispose();
      brocarios.dispose();
      disposeBitCache(); // geometrias das brocas: ficam em cache enquanto a cena existe
      pescadores.dispose();
      pickup.dispose();
      rooms.dispose();
    },
  };
}

export function useFurnitureSync({ sceneApiRef, layout, layoutRef, openDrawer, selectedToolId, openBox, selectedCellId, selectedId, liftedHole = null, stampSlot = null, away = NO_AWAY, toolbox = null }) {
  const toolboxRef = useRef(toolbox);
  toolboxRef.current = toolbox;
  useEffect(() => {
    if (toolbox) api()?.toolbox.sync(toolbox);
  }, [toolbox?.view, toolbox?.mode, toolbox?.barPx, toolbox?.items, toolbox?.spots, toolbox?.tray, toolbox?.latched, toolbox?.badges, toolbox?.shake]); // eslint-disable-line react-hooks/exhaustive-deps
  const awayRef = useRef(away);
  awayRef.current = away;
  const liftedHoleRef = useRef(liftedHole);
  liftedHoleRef.current = liftedHole;
  const stampSlotRef = useRef(stampSlot);
  stampSlotRef.current = stampSlot;
  useEffect(() => {
    api()?.setStampSlot(stampSlot);
  }, [stampSlot]); // eslint-disable-line react-hooks/exhaustive-deps
  // Furo escolhido no cartão do brocário: a broca dele fica levantada.
  useEffect(() => {
    api()?.lift.select(selectedId, liftedHole);
  }, [selectedId, liftedHole]); // eslint-disable-line react-hooks/exhaustive-deps
  const openRef = useRef(openDrawer);
  openRef.current = openDrawer;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const selectedToolRef = useRef(selectedToolId);
  selectedToolRef.current = selectedToolId;
  const openBoxRef = useRef(openBox);
  openBoxRef.current = openBox;
  const cellRef = useRef(selectedCellId);
  cellRef.current = selectedCellId;
  const api = () => sceneApiRef.current?.furniture;
  // Gaveteiros: entram, saem, mudam de lugar e de estado sem recriar a cena.
  const cabinetsKey = JSON.stringify(layout.cabinets || []);
  useEffect(() => {
    api()?.syncCabinets(layoutRef.current.cabinets);
    api()?.drawer.sync(openRef.current, { refresh: true }); // conteúdo da gaveta aberta mudou
  }, [cabinetsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Brocários: entram, saem e mudam de broca sem recriar a cena; a tampa abre no selecionado.
  const brocariosKey = JSON.stringify(layout.brocarios || []);
  useEffect(() => {
    const f = api();
    if (!f) return;
    f.syncBrocarios(layoutRef.current.brocarios);
    const b = (layoutRef.current.brocarios || []).find((x) => x.id === selectedId);
    f.brocario.sync(selectedId, b ? JSON.stringify([b.id, b.on, b.x, b.z, b.rotation]) : undefined); // mudou de lugar: a câmera vai atrás
  }, [brocariosKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    api()?.brocario.sync(selectedId);
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    api()?.drawer.sync(openDrawer, { stay: selectedId }); // fechou com o gaveteiro selecionado: fica nele
    api()?.drawer.highlight(selectedToolRef.current);
  }, [openDrawer?.cabinetId, openDrawer?.drawerId, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    api()?.drawer.highlight(selectedToolId);
  }, [selectedToolId, cabinetsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Salas: entram, saem e mudam sem recriar a cena (só a sala que mudou é refeita).
  const roomsKey = JSON.stringify(layout.rooms || []);
  useEffect(() => {
    api()?.syncRooms(layoutRef.current);
  }, [roomsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Armários pescador: idem; conteúdo da caixa aberta mudou (ou o armário foi refeito): reabre.
  const pescadoresKey = JSON.stringify(layout.pescadores || []);
  useEffect(() => {
    const f = api();
    if (!f) return;
    f.syncPescadores(layoutRef.current.pescadores);
    f.pescador.sync(openBoxRef.current, { refresh: true, stay: selectedId });
    f.pescador.highlight(cellRef.current);
  }, [pescadoresKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    api()?.pescador.sync(openBox, { stay: selectedId });
    api()?.pescador.highlight(cellRef.current);
  }, [openBox?.pescadorId, openBox?.boxId, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    api()?.pescador.highlight(selectedCellId);
  }, [selectedCellId]); // eslint-disable-line react-hooks/exhaustive-deps
  // Caixas de pescador fora do lugar e a pilha no ponto de recolha (o armário refeito volta pintado).
  const awayKey = JSON.stringify([...away]);
  const areasKey = JSON.stringify((layout.areas || []).filter((a) => a.type === "pickup"));
  useEffect(() => {
    api()?.syncAway(layoutRef.current, awayRef.current);
  }, [awayKey, areasKey, pescadoresKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return { openRef, selectedToolRef, openBoxRef, cellRef, awayRef, selectedIdRef, liftedHoleRef, stampSlotRef, toolboxRef };
}
