import * as THREE from "three";
import { releaseGoal, trackVelocity, velocityOf } from "../core/orbitMomentum.js";
import { applyLod } from "./rackLod.js";
import { createItemDrag } from "./dragItem.js";
import { clampRadius } from "./zoomLimits.js";
import { createWheelHandler, freeLook, mouseMode } from "./mouseLook.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";
import { createDoubleTap } from "../doubleTap.js";
import { focusView } from "../../domain/mobile/focus.js";

// Mouse e toque na cena: clicar (abrir caixa, selecionar, desenhar, GPS), arrastar (kanban, área,
// giro com embalo), pinça, hover das caixas e duplo clique. Devolve a função que desliga tudo.
export function attachPointerInput(stage, { rig, picking, drawer }, deps) {
  const { camera, renderer, cabinetMeshes, pescadorMeshes, drawnMeshes, maxRadius, raycaster, reducedMotion, state } = stage;
  const furniture = () => [...cabinetMeshes.values(), ...(stage.brocarioMeshes?.values() || []), ...pescadorMeshes.values(), ...(stage.roomMeshes?.values() || [])]; // gaveteiros, brocários, pescadores e salas
  const { controls } = rig;
  const { pickableRacks, snapPoint, showGhost, updateLabel, rayInHome, ghost, preview, hoverFx } = picking;
  const { layoutRef, toolRef, draftRef, presetRef, navRef, viewOnlyRef, selectedRef, focusRef } = deps;
  const { setSelected, setSelectedSlotId, setNotice, setDraft, setCursorWorld, setCursorScreen } = deps;
  const drag = createItemDrag(stage, controls, deps);
  let clickStart = null;
  const pointer = new THREE.Vector2();
  const activePointers = new Map();
  let pinchDistance = 0, orbitSamples = []; // orbitSamples: últimos movimentos do giro (para o embalo ao soltar)
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const updatePointer = (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const doubleTap = createDoubleTap();
  let lastPointerType = "mouse";
  const onDown = (e) => {
    controls.look = mouseMode({ button: e.button, shiftKey: e.shiftKey, pointerType: e.pointerType || "mouse", closeUp: state.closeUp });
    if (!controls.look) return;
    if (controls.look === "turn") { // direito/meio/Shift: só gira e inclina (não seleciona nem arrasta móveis)
      Object.assign(controls, { down: true, dragging: null, lastX: e.clientX, lastY: e.clientY });
      rig.stop();
      orbitSamples = [];
      renderer.domElement.setPointerCapture(e.pointerId);
      return;
    }
    lastPointerType = e.pointerType || "mouse";
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    rig.stop();
    if (activePointers.size > 1) {
      controls.dragging = null;
      controls.down = true;
      const points = [...activePointers.values()];
      pinchDistance = Math.hypot(points[0].x-points[1].x, points[0].y-points[1].y);
      renderer.domElement.setPointerCapture(e.pointerId);
      return;
    }
    const wasHovered = state.hoveredSlot; // a caixa puxada pelo hover (o clique pode cair no "buraco" dela)
    hoverFx.hover(null, performance.now());
    state.hoveredSlot = null;
    controls.down = true;
    orbitSamples = [];
    clickStart = { x: e.clientX, y: e.clientY, bin: null };
    controls.lastX = e.clientX;
    controls.lastY = e.clientY;
    const screen = updatePointer(e);
    setCursorScreen(screen);
    raycaster.setFromCamera(pointer, camera);
    // GPS: escolhendo "minha posição" — o clique no chão vira a localização.
    if (navRef?.current?.picking && raycaster.ray.intersectPlane(plane, hit)) {
      navRef.current.onPick?.({ x: hit.x, z: hit.z });
      controls.down = false;
      clickStart = null;
      return;
    }
    // Estação pronta: um clique coloca a área no tamanho escolhido.
    if (!viewOnlyRef.current && toolRef.current === "area" && presetRef?.current) {
      if (raycaster.ray.intersectPlane(plane, hit)) {
        const c = showGhost(snapPoint(hit.x, hit.z));
        if (c) presetRef.current.onPlace?.(c);
      }
      controls.down = false;
      return;
    }
    if (!viewOnlyRef.current && (toolRef.current === "area" || toolRef.current === "path")) {
      if (raycaster.ray.intersectPlane(plane, hit)) {
        const point = snapPoint(hit.x, hit.z);
        const next = [...draftRef.current, point];
        draftRef.current = next;
        setDraft(next);
        setCursorWorld(point);
        preview.refresh(next, null);
      }
      controls.down = false;
      return;
    }
    controls.toolDrag = state.drawerOpen && !viewOnlyRef.current && Boolean(drawer?.grab?.(raycaster)); // quadro: a ferramenta vai junto com o mouse
    let hits = raycaster.intersectObjects([...pickableRacks(), ...furniture(), ...drawnMeshes], true);
    // clicou onde a caixa puxada estava (ela saiu de baixo do mouse): o clique vale para ela
    let first = hits[0]?.object;
    while (first && !first.userData.slotId && !first.userData.id) first = first.parent;
    if (wasHovered && !first?.userData.slotId && rayInHome(wasHovered)) hits = [{ object: wasHovered.userData.crate }];
    if (hits.length) {
      const hitObject = hits[0].object;
      let slotOwner = null,
        drawerOwner = null,
        toolOwner = null;
      let o = hitObject;
      while (o.parent && !o.userData.id) {
        if (o.userData.slotId) slotOwner = o;
        if (o.userData.drawerId) drawerOwner = o;
        if (o.userData.toolId && !toolOwner) toolOwner = o;
        o = o.parent;
      }
      // estantes e gaveteiros se arrastam; áreas e caminhos não (a área tem o próprio arrasto)
      // com uma gaveta aberta o gaveteiro não sai do lugar (o clique é na gaveta ou na ferramenta)
      if (!viewOnlyRef.current && (!o.userData.kind || ((o.userData.kind === "cabinet" || o.userData.kind === "brocario" || o.userData.kind === "pescador" || o.userData.kind === "room") && !state.drawerOpen && !state.boxOpen))) drag.begin(o);
      else controls.dragging = null;
      if (clickStart && drawerOwner) clickStart.drawer = { cabinetId: o.userData.id, drawerId: drawerOwner.userData.drawerId, toolId: toolOwner?.userData.toolId ?? null };
      // Área/estação selecionada: arrastar move (leva as estações), no plano da altura agarrada (peça alta).
      const kind = o.userData.kind, grab = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(hits[0].point?.y ?? 0)); // caixa puxada: sem ponto
      if (!viewOnlyRef.current && (kind === "area" || kind === "station") && selectedRef?.current === o.userData.id && raycaster.ray.intersectPlane(grab, hit)) {
        const roots = kind === "area" ? [o, ...stage.drawnMeshes.filter((m) => m.userData.kind === "station" && m.userData.areaId === o.userData.id)] : [o];
        controls.draggingArea = { id: o.userData.id, kind, roots, grab, start: snapPoint(hit.x, hit.z), dx: 0, dz: 0 };
      }
      setSelected(o.userData.id);
      if (clickStart) clickStart.bin = slotOwner;
      if (slotOwner) {
        setSelectedSlotId(slotOwner.userData.slotId);
        setNotice(`${o.userData.id} · caixa ${slotOwner.userData.slotId}`);
      } else {
        setSelectedSlotId(null);
      }
    }
    renderer.domElement.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    if (activePointers.has(e.pointerId)) activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size > 1) {
      const points = [...activePointers.values()];
      const nextDistance = Math.hypot(points[0].x-points[1].x, points[0].y-points[1].y);
      controls.radiusGoal = clampRadius(controls.radiusGoal + (pinchDistance - nextDistance) * 0.08 * (state.closeUp ? controls.radius / 30 : 1), { maxRadius, closeUp: state.closeUp });
      controls.radius = controls.radiusGoal; // pinça segue os dedos 1:1
      pinchDistance = nextDistance;
      return;
    }
    if (!controls.down) {
      if (toolRef.current === "select") {
        updatePointer(e);
        raycaster.setFromCamera(pointer, camera);
        let hit = raycaster.intersectObjects(pickableRacks(), true)[0]?.object;
        // estante sob o mouse fica "de perto" (caixas de verdade) enquanto o mouse estiver nela:
        // de longe as caixas não respondem, e a troca na fronteira fazia a caixa ir e voltar
        let rack = hit;
        while (rack && !rack.userData.id) rack = rack.parent;
        if (rack?.userData.bins) {
          rack.userData.nearUntil = performance.now() + 700;
          if (rack.userData.lod?.near === false) {
            applyLod(rack, { near: true, contents: false });
            rack.updateMatrixWorld(true);
            hit = raycaster.intersectObjects(pickableRacks(), true)[0]?.object;
          }
        }
        let owner = hit;
        while (owner && !owner.userData.slotId) owner = owner.parent;
        // A caixa puxada sai do lugar e o mouse fica no "buraco": continua sendo ela enquanto o
        // mouse estiver no espaço original dela (senão ela volta, é puxada de novo e treme).
        if (!owner && state.hoveredSlot && rayInHome(state.hoveredSlot)) owner = state.hoveredSlot;
        const nextHoveredSlot = owner || null;
        if (nextHoveredSlot !== state.hoveredSlot) {
          state.hoveredSlot = nextHoveredSlot;
          updateLabel(state.hoveredSlot);
        }
        hoverFx.hover(state.hoveredSlot, performance.now());
        // gaveta aberta: o código da ferramenta sob o mouse
        const toolUnder = state.drawerOpen ? drawer?.pick(raycaster) : null;
        drawer?.hover(toolUnder);
        renderer.domElement.style.cursor = navRef?.current?.picking ? "crosshair" : state.hoveredSlot || toolUnder ? "pointer" : "grab";
      }
      if (toolRef.current === "area" && presetRef?.current) {
        hoverFx.hover(null, performance.now());
        updatePointer(e);
        raycaster.setFromCamera(pointer, camera);
        if (raycaster.ray.intersectPlane(plane, hit)) showGhost(snapPoint(hit.x, hit.z));
        renderer.domElement.style.cursor = "copy";
        return;
      }
      ghost.visible = false;
      if (toolRef.current === "area" || toolRef.current === "path") {
        hoverFx.hover(null, performance.now());
        const screen = updatePointer(e);
        setCursorScreen(screen);
        raycaster.setFromCamera(pointer, camera);
        if (raycaster.ray.intersectPlane(plane, hit)) {
          const point = snapPoint(hit.x, hit.z);
          setCursorWorld((prev) =>
            !prev || prev.x !== point.x || prev.z !== point.z ? point : prev,
          );
          preview.refresh(draftRef.current, point);
        }
      }
      return;
    }
    const dx = e.clientX - controls.lastX,
      dy = e.clientY - controls.lastY;
    controls.lastX = e.clientX;
    controls.lastY = e.clientY;
    if (controls.draggingArea) {
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const drag = controls.draggingArea;
      if (raycaster.ray.intersectPlane(drag.grab, hit)) {
        const p = snapPoint(hit.x, hit.z);
        drag.dx = p.x - drag.start.x;
        drag.dz = p.z - drag.start.z;
        drag.roots.forEach((r) => r.position.set(drag.dx, 0, drag.dz));
      }
      return;
    }
    if (controls.toolDrag) return void (updatePointer(e), raycaster.setFromCamera(pointer, camera), drawer.dragTo(raycaster));
    if (controls.dragging) {
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(plane, hit)) drag.move(snapPoint(hit.x, hit.z));
    } else {
      // deslizar, girar/inclinar ou o giro antigo seguem o mouse/dedo 1:1; a velocidade do giro fica para o embalo
      const look = { controls, rig, viewportH: renderer.domElement.clientHeight || 800, bounds: hallBounds(layoutRef.current.hall), maxRadius, closeUp: state.closeUp };
      const turn = freeLook(controls.look, { dx, dy }, look);
      if (turn) orbitSamples = trackVelocity(orbitSamples, turn, performance.now());
    }
  };
  const onUp = (e) => {
    activePointers.delete(e.pointerId);
    // Clique sem arrastar: abre a caixa clicada (de novo na mesma fecha; no vazio, fecha).
    if (clickStart && !activePointers.size && Math.hypot(e.clientX - clickStart.x, e.clientY - clickStart.y) < 6) {
      const bin = clickStart.bin;
      hoverFx.open(bin && bin !== hoverFx.opened() ? bin : null, performance.now());
      if (clickStart.drawer) deps.onOpenDrawerRef?.current?.(clickStart.drawer.cabinetId, clickStart.drawer.drawerId, clickStart.drawer.toolId);
      if (e.pointerType !== "mouse") {
        // dedo não passa por cima: o toque na ferramenta mostra o código e a levanta (no vazio, apaga)
        if (state.drawerOpen) { updatePointer(e); raycaster.setFromCamera(pointer, camera); drawer?.hover(drawer.pick(raycaster)); }
        if (doubleTap(e)) onDoubleClick(e, true);
      }
    }
    clickStart = null;
    if (activePointers.size) { controls.down = true; return; }
    if (controls.draggingArea) {
      const { id, kind, roots, dx, dz } = controls.draggingArea;
      controls.draggingArea = null;
      // grava no lugar novo (a cena troca os grupos deslocados pelos refeitos); não coube: volta
      const ops = deps.stationOpsRef?.current;
      const saved = (dx || dz) && ops && (kind === "area" ? ops.moveArea(id, dx, dz) : ops.poseBy(id, dx, dz));
      if (!saved) roots.forEach((r) => r.position.set(0, 0, 0));
    }
    if (controls.toolDrag) {
      controls.toolDrag = false;
      deps.onPlaceToolRef?.current?.(drawer.release()); // largou a ferramenta do quadro (null: nem saiu do lugar)
    } else if (controls.dragging) {
      drag.drop();
    } else if (orbitSamples.length && !reducedMotion) {
      // soltou girando: continua com a velocidade do gesto e desacelera
      controls.angleGoal = releaseGoal(controls.angle, velocityOf(orbitSamples, performance.now()));
    }
    orbitSamples = [];
    controls.down = false;
  };
  const onDoubleClick = (e, fromTap = false) => {
    if (!fromTap && lastPointerType !== "mouse") return; // no toque quem decide é o duplo toque acima (o iOS nem sempre manda o dblclick)
    if (state.drawerOpen || state.boxOpen) return; // gaveta/caixa aberta: o clique é nela, a câmera fica nela
    updatePointer(e);
    raycaster.setFromCamera(pointer, camera);
    let rack = raycaster.intersectObjects([...pickableRacks(), ...furniture()], true)[0]?.object;
    while (rack && !rack.userData.id) rack = rack.parent;
    const cabinet = [...(layoutRef.current.cabinets || []), ...(layoutRef.current.brocarios || []), ...(layoutRef.current.pescadores || [])].find((item) => item.id === rack?.userData.id);
    if (cabinet) {
      setSelected(cabinet.id);
      const v = !cabinet.bits && focusView(layoutRef.current, cabinet.id); // brocário: o controle dele chega bem perto
      (v ? focusRef.current(v.x, v.z, v.radius, v.angle, v.y) : stage.refocusBrocario?.());
      const what = cabinet.bits ? "broca" : cabinet.boxes ? "caixa" : cabinet.model === "quadro" ? "ferramenta" : "gaveta";
      return setNotice(cabinet.name + (fromTap ? " · toque numa " : " · clique numa ") + what + " para abrir");
    }
    const kanban = layoutRef.current.kanbans.find((item) => item.id === rack?.userData.id);
    const other = !kanban && stage.site?.pick(raycaster, [stage.layers.structure]); // outro prédio do pátio (as paredes tapam)
    if (!kanban) return other && deps.onEnterOtherRef?.current?.(other, rig.view()); // vista atual: o voo parte dela
    setSelected(kanban.id);
    focusRef.current(kanban.x, kanban.z, 11, THREE.MathUtils.degToRad(kanban.rotation || 0));
    setNotice(kanban.name + (fromTap ? " · toque numa caixa para ver o conteúdo" : " · passe o cursor sobre uma caixa para ver o conteúdo"));
  };
  const floorUnder = (e) => (updatePointer(e), raycaster.setFromCamera(pointer, camera), raycaster.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null);
  const onWheel = createWheelHandler({ controls, rig, state, maxRadius, floorUnder, bounds: () => hallBounds(layoutRef.current.hall) });
  const onLeave = () => { drawer?.hover(null); ghost.visible = false; state.hoveredSlot = null; updateLabel(null); renderer.domElement.style.cursor = "grab"; hoverFx.hover(null, performance.now()); };
  const listeners = [
    ["dblclick", onDoubleClick],
    ["contextmenu", (e) => e.preventDefault()],
    ["wheel", onWheel],
    ["pointerdown", onDown],
    ["pointermove", onMove],
    ["pointerup", onUp],
    ["pointercancel", onUp],
    ["pointerleave", onLeave],
  ];
  listeners.forEach(([type, fn]) => renderer.domElement.addEventListener(type, fn, type === "wheel" ? { passive: false } : undefined));
  return () => listeners.forEach(([type, fn]) => renderer.domElement.removeEventListener(type, fn));
}
