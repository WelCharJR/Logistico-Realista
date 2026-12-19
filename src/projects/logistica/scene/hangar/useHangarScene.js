import { useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { paintBins } from "./buildKanban.js";
import { disposeTree } from "../core/theme.js";
import { disposeFadeClones, setRackOpacity } from "../core/occlusion.js";
import { createStage } from "./createStage.js";
import { createDrawnLayer } from "./drawnLayer.js";
import { createIntro } from "./introAnimation.js";
import { createCameraRig } from "./cameraRig.js";
import { createPicking } from "./picking.js";
import { attachPointerInput } from "./pointerInput.js";
import { attachTouchInput } from "./touchInput.js";
import { createScreenOf } from "./screenOf.js";
import { applyViewInset } from "../core/viewInset.js";
import { createTapMovePreview } from "./tapMovePreview.js";
import { createSearchFocus } from "./searchFocus.js";
import { createFurniture, useFurnitureSync } from "./furniture.js";
import { createDrawLoop } from "./drawLoop.js";
import { roofView } from "../site/flyIn.js";
import { createWarmup } from "./warmup.js";
import { drawnLimits, sliceDrawn } from "./drawnChunks.js";
import { viewToLocal, viewToWorld } from "../../domain/factory/pose.js";
import { hasEntrances } from "../../domain/rooms/entrances.js";

// Cena Three.js do hangar: câmera, luzes, galpão, kanbans, áreas, caminhos e mouse.
// Só é recriada quando muda a posição dos kanbans, as áreas ou os caminhos (mesmas dependências de antes).
// As partes ficam em arquivos próprios (createStage, drawnLayer, introAnimation, cameraRig, picking,
// pointerInput, searchFocus, drawLoop); aqui ficam os refs, os efeitos de sincronização e a limpeza.
export { DEFAULT_VIEW, hallScale, overviewFor } from "./createStage.js";

export function useHangarScene({
  canvas,
  layout,
  kanbanPositions,
  selectedId = null,
  openDrawer = null, // { cabinetId, drawerId } da gaveta aberta
  selectedToolId = null,
  openBox = null, // { pescadorId, boxId } da caixa aberta do armário pescador
  selectedCellId = null,
  liftedHole = null, // furo escolhido no cartão do brocário (a broca dele fica levantada)
  stampSlot = null, // posição escolhida no cartão da caixa de estampos (marcada na caixa aberta)
  toolbox = null, // caixa de ferramentas: { view, barPx, barArea, items, spots, tray, latched, badges, shake, onTap, onDrawer } (useToolbox)
  away = undefined, // Map("PE-01:3" → status): caixas de pescador fora do lugar (fila de reposição)
  showStructure,
  showGrid,
  factory = null, // fábrica inteira: o pátio aparece em volta do hangar ativo (activeId)
  activeId = null,
  active = true, // false: a tela fica montada e escondida (cache do último hangar), laço parado
  touch = false, // celular: gestos de toque (touchInput) no lugar do mouse
  refs,
  setters,
}) {
  const { layerRefs, clearPreviewRef, viewRef, doorRef } = refs;
  const activeRef = useRef(active);
  activeRef.current = active;
  const loopRef = useRef(null); // { run(), resize() } do palco atual
  const builtOnceRef = useRef(false); // palco refeito (kanban novo, tamanho): primeiro lote na hora
  // antes de pintar: a tela que reaparece já mostra um quadro novo (o canvas escondido está vazio)
  useLayoutEffect(() => {
    if (!loopRef.current) return;
    loopRef.current.run();
    if (active) loopRef.current.showNow();
  }, [active]);

  // Sempre o layout mais recente (a cena não é recriada ao adicionar ou editar itens).
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const slotGroupsRef = useRef([]);
  // Recolore as caixas quando o conteúdo muda (cadastro, remoção, quantidade, conferência), sem recriar a cena.
  const slotKeys = layout.kanbans.map((k) => k.id + ":" + k.slots.map((s) => (s.code ? [s.code, s.qty, s.min, s.capacity, s.checkedAt].join(",") : "")).join(";"));
  const slotsKey = slotKeys.join("|");
  // Só repinta os kanbans que mudaram (digitar um código mexe em um só; com muitos kanbans,
  // repintar todos a cada letra travava).
  const paintedRef = useRef(new Map());
  useEffect(() => {
    const changed = new Set();
    layoutRef.current.kanbans.forEach((k, i) => {
      if (paintedRef.current.get(k.id) === slotKeys[i]) return;
      paintedRef.current.set(k.id, slotKeys[i]);
      changed.add(k.id);
    });
    if (changed.size) paintBins(slotGroupsRef.current.filter((b) => changed.has(b.userData.kanbanId)), layoutRef.current.kanbans);
  }, [slotsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // A cena só é recriada quando entram/saem kanbans ou muda o tamanho do hangar. Mover/girar um
  // kanban e editar áreas/caminhos atualiza só o que mudou (recriar tudo dava uma travada).
  const sceneApiRef = useRef(null);
  const kanbanIds = layout.kanbans.map((k) => k.id).join("|");
  useEffect(() => {
    sceneApiRef.current?.placeKanbans(layout.kanbans);
  }, [kanbanPositions]); // eslint-disable-line react-hooks/exhaustive-deps
  // Gaveteiros e armários pescador (camadas, gaveta/caixa aberta): furniture.js
  const furnitureRefs = useFurnitureSync({ sceneApiRef, layout, layoutRef, openDrawer, selectedToolId, openBox, selectedCellId, selectedId, liftedHole, stampSlot, away, toolbox });
  // Área selecionada: linhas de abastecimento dos kanbans que têm os materiais dela.
  // Também os anéis dos itens dentro dela: acompanham gaveteiros, brocários e pescadores movidos.
  const furniturePositions = [...(layout.cabinets || []), ...(layout.brocarios || []), ...(layout.pescadores || [])].map((o) => `${o.id}:${o.x},${o.z},${o.on || ""}`).join("|");
  useEffect(() => {
    sceneApiRef.current?.showSupply(selectedId);
  }, [selectedId, slotsKey, layout.areas, kanbanPositions, furniturePositions]);
  // slotsKey e pescadores também: uma caixa que acaba (ou um material guardado no pescador) muda a estação.
  useEffect(() => {
    sceneApiRef.current?.syncDrawn(layout.areas, layout.paths);
  }, [layout.areas, layout.paths, slotsKey, layout.pescadores]);

  // Pátio em volta: a fábrica mudou (outro prédio movido, renomeado, alertas...) só sincroniza.
  const factoryRef = useRef(factory);
  factoryRef.current = factory;
  const siteRef = useRef(null); // o palco (stage.site aparece quando o pátio em volta é montado)
  useEffect(() => {
    if (factory) siteRef.current?.site?.sync(factory);
  }, [factory]);

  // altura, portões e docas também mudam a casca do galpão: recriam a cena (e a porta fixa antiga,
  // que some quando o hangar ganha a primeira entrada de pessoas e volta se a última sair)
  const hallKey = [layout.hall?.width, layout.hall?.depth, layout.hall?.height, layout.gates?.start, layout.gates?.end, layout.docks, hasEntrances(layout)].join("x");
  useEffect(() => {
    // Montada escondida (voo de entrada): o palco é criado no quadro seguinte ao clique, separado
    // do commit do React; o resto vem por partes no laço escondido.
    const hidden = !activeRef.current && !builtOnceRef.current;
    if (!hidden) return setup(false);
    let cleanup = null;
    const frame = requestAnimationFrame(() => (cleanup = setup(true)));
    return () => {
      cancelAnimationFrame(frame);
      cleanup?.();
    };
  }, [kanbanIds, hallKey]); // eslint-disable-line react-hooks/exhaustive-deps

  function setup(hidden) {
    const mountStart = performance.now();
    const host = canvas.current;
    // deps: os refs e setters do app, com os mesmos nomes, mais o layout mais recente.
    const deps = { ...refs, ...setters, layoutRef };
    // Montada escondida: pátio em volta, enfeites, áreas e caminhos e estantes ficam para o laço
    // escondido, por partes. Visível (sem voo escondido): tudo na hora, sem piscar.
    const site = factoryRef.current && activeId ? { getFactory: () => factoryRef.current, activeId } : null;
    const getKanbans = () => layoutRef.current.kanbans;
    const stage = createStage(host, layoutRef.current, { showStructure, showGrid, site, getKanbans, later: hidden }); // o layout mais recente
    siteRef.current = stage;
    const { scene, camera, renderer, kanbanMeshes, lifts, racks, state } = stage;
    layerRefs.current = stage.layers;
    slotGroupsRef.current = stage.slotGroups;
    const drawn = createDrawnLayer(stage, deps, { initial: !hidden });
    // áreas e caminhos por partes: um por tarefa; até lá, a sincronização só vê os já liberados.
    // A última tarefa sempre libera tudo (também num hangar vazio).
    let drawnLimit = hidden ? 0 : Infinity;
    const syncDrawn = (areas, paths) => drawn.sync(...sliceDrawn(areas, paths, drawnLimit));
    if (hidden) {
      const { areas, paths } = layoutRef.current;
      drawnLimits(areas.length + paths.length).forEach((limit) =>
        stage.builder.add(() => {
          drawnLimit = limit;
          syncDrawn(layoutRef.current.areas, layoutRef.current.paths);
        }),
      );
    }
    const intro = createIntro(stage);
    const rig = createCameraRig(stage, deps);
    const { controls } = rig;
    const furniture = createFurniture(stage, { rig, controls, layoutRef, focusRef: refs.focusRef, refs: furnitureRefs });
    const drawer = furniture.input; // hover/pick das ferramentas e a animação de gavetas e caixas
    sceneApiRef.current = {
      furniture,
      showSupply: drawn.showSupply,
      syncDrawn,
      // mover/girar kanban: só reposiciona a estante (a que está sendo arrastada fica com o mouse)
      placeKanbans: (kanbans) =>
        kanbans.forEach((k) => {
          const m = kanbanMeshes.get(k.id);
          if (!m || controls.dragging === k.id || state.tapMoving === k.id) return;
          m.rotation.y = THREE.MathUtils.degToRad(k.rotation || 0);
          if (lifts.get(k.id)?.slide) return; // voltando deslizando: a animação termina no lugar salvo
          m.position.set(k.x, m.position.y, k.z); // a altura é da animação de pegar/soltar
        }),
    };
    const picking = createPicking(stage, deps);
    const { hoverFx } = picking;
    // celular: toque estilo Sims (touchInput) no lugar do mouse; as bolhas seguem screenOfRef
    const detach = (touch ? attachTouchInput : attachPointerInput)(stage, { rig, picking, drawer }, deps);
    if (refs.screenOfRef) refs.screenOfRef.current = createScreenOf(stage, layoutRef);
    if (refs.rigRef) refs.rigRef.current = rig;
    if (refs.movePreviewRef) refs.movePreviewRef.current = createTapMovePreview(stage);
    refs.tapMoveRef?.current?.resync?.(); // mover em andamento quando a cena foi refeita
    if (refs.cameraAngleRef) refs.cameraAngleRef.current = () => controls.angle;
    const search = createSearchFocus(stage, { rig, picking }, deps);
    const draw = createDrawLoop(stage, { drawn, intro, rig, picking, search, drawer }, deps);
    if (stage.perf) Object.assign(stage.perf, { mountMs: performance.now() - mountStart, mountEnd: performance.now(), rendererMs: stage.rendererMs });
    // Sem voo escondido para esconder a montagem (refeita na mesma tela, movimento reduzido, link
    // direto, duplo clique noutro prédio visto de dentro): tudo de uma vez, como antes.
    if (!hidden) stage.builder.step(Infinity, draw.prepare);
    // marcado no primeiro quadro (o StrictMode monta e desmonta antes de desenhar)
    const frame = (time) => {
      builtOnceRef.current = true;
      draw(time);
    };
    // Visível: o quadro inteiro. Escondida: laço de desenho parado; termina a montagem (durante o
    // voo de entrada) e pré-aquece a GPU para a troca de tela não compilar nem subir nada.
    const warm = createWarmup(stage);
    // O pré-aquecimento começa assim que o resto do palco e a primeira estante existem (o voo é mais
    // curto que a montagem de todas as estantes; as outras usam os mesmos materiais).
    const buildOnly = () => {
      builtOnceRef.current = true;
      const built = stage.builder.step(undefined, draw.prepare);
      const warmed = (stage.builder.tasksDone() && racks.length > 0) || built ? warm.step() : false;
      if (built && warmed) renderer.setAnimationLoop(null);
    };
    const run = () => renderer.setAnimationLoop(activeRef.current ? frame : stage.builder.done() ? null : buildOnly);
    run();
    // Saída pelo teto: sobe até a vista em cima do hangar (no ângulo atual) e chama onDone(vista no pátio).
    if (doorRef) {
      doorRef.current = {
        depart(onDone) {
          const b = factoryRef.current?.buildings.find((o) => o.id === activeId);
          if (!b) return onDone(null);
          const world = roofView(b, viewToWorld(b, rig.view()).angle);
          rig.depart(viewToLocal(b, world), () => onDone(world));
        },
      };
    }
    // Só para medir (desenvolvimento ou VITE_PERF=1): números do renderizador para medir desempenho (window.__hangar).
    if (stage.measure) window.__hangar = { renderer, scene, camera, stats: () => ({ ...renderer.info.render, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }), build: () => ({ ...stage.builder.stats }), warm: () => ({ ...warm.stats }), perf: () => ({ ...stage.perf }), opened: () => hoverFx.opened()?.userData.slotId || null, hovered: () => state.hoveredSlot ? state.hoveredSlot.userData.kanbanId + ' ' + state.hoveredSlot.userData.slotId + (state.hoveredSlot.userData.pullDirection < 0 ? ' (verso)' : '') : null };
    let sheetInset = refs.insetRef?.current || 0; // altura (px) da folha do celular por cima da cena
    let boxInset = 0; // e a da caixa de ferramentas
    let inset = sheetInset;
    stage.state.inset = inset; // a câmera usa para aproximar sem cortar (fitRadius)
    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return; // escondida (display: none)
      camera.aspect = w / h;
      applyViewInset(camera, w, h, inset);
      // mesmo tamanho (ex.: pré-aquecida no tamanho da janela): não mexe no canvas, que esperaria a GPU
      const canvasEl = renderer.domElement;
      if (canvasEl.width === Math.floor(w * renderer.getPixelRatio()) && canvasEl.height === Math.floor(h * renderer.getPixelRatio()) && canvasEl.style.width === w + "px") return;
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", resize);
    if (inset) resize(); // cena refeita com a folha aberta: já nasce centralizada acima dela
    // folha do celular por cima: o alvo fica no meio da área livre acima dela
    const covered = () => {
      inset = stage.state.inset = Math.max(sheetInset, boxInset);
      if (host.clientWidth && host.clientHeight) applyViewInset(camera, host.clientWidth, host.clientHeight, inset);
    };
    if (refs.insetFnRef) refs.insetFnRef.current = (px) => ((sheetInset = px), covered());
    stage.setBoxInset = (px) => ((boxInset = px), covered());
    // escondida, a tela não acompanhou o tamanho da janela
    loopRef.current = { run, showNow: () => {
        if (stage.perf) stage.perf.showAt = performance.now();
        resize();
        frame(document.timeline?.currentTime ?? performance.now());
      } };
    return () => {
      loopRef.current = null;
      warm.dispose();
      if (doorRef) doorRef.current = null;
      if (!viewRef.current?.reset) viewRef.current = { angle: controls.angle, radius: controls.radius, x: controls.target.x, z: controls.target.z, tilt: controls.tilt };
      renderer.setAnimationLoop(null);
      detach();
      picking.dispose();
      draw.dispose();
      window.removeEventListener("resize", resize);
      if (refs.insetFnRef) refs.insetFnRef.current = () => {};
      if (refs.movePreviewRef) refs.movePreviewRef.current = null;
      picking.preview.clear();
      clearPreviewRef.current = () => {};
      sceneApiRef.current = null;
      siteRef.current = null;
      stage.site?.dispose();
      drawn.dispose();
      stage.dayNight.dispose();
      stage.dragFx.dispose();
      search.dispose();
      furniture.dispose();
      racks.forEach((g) => {
        setRackOpacity(g, 1);
        disposeFadeClones(g);
      });
      disposeTree(scene);
      renderer.forceContextLoss(); // troca de tela frequente: não acumular contextos WebGL
      renderer.dispose();
      host.removeChild(renderer.domElement);
      if (stage.measure && window.__hangar?.renderer === renderer) delete window.__hangar;
    };
  }
}
