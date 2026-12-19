import * as THREE from "three";
import { furnitureMeshes } from "./furnitureMeshes.js";
import { classifyTouch, panDelta, twoFinger } from "../../domain/mobile/gestures.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";
import { clampRadius } from "./zoomLimits.js";
import { createDoubleTap } from "../doubleTap.js";

// Toque do celular (no lugar do pointerInput do PC), estilo The Sims Mobile:
//   1 dedo arrastando = desliza pelo chão; pinça = zoom; dois dedos girando = gira;
//   dois dedos subindo/descendo juntos = inclina; toque = deps.touchRef.current.onTap(hit).
// touchRef.current = { mode: "camera" | "move" | "draw" | "preset", movingId?, onTap(hit),
//   onDoubleTap(hit) (sem ela, dois toques são dois toques), onDragItem(point), onDragEnd() }. Em "move", o dedo que cai no móvel em movimento arrasta ele;
// fora dele, desliza a câmera. hit = { id, kind, slotId?, drawerId?, toolId? } | { floor: { x, z } }.
// Quadro de ferramentas aberto: o dedo que cai numa ferramenta arrasta ela (deps.onPlaceToolRef).
export function attachTouchInput(stage, { rig, picking, drawer }, deps) {
  const { camera, renderer, drawnMeshes, maxRadius, raycaster, state } = stage;
  const { controls } = rig;
  const { pickableRacks, snapPoint } = picking;
  const { layoutRef, touchRef } = deps;
  const el = renderer.domElement;
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    hit = new THREE.Vector3();
  const pointers = new Map();
  const doubleTap = createDoubleTap(); // dedo; com mouse (teste no PC) vale o dblclick abaixo
  let start = null; // primeiro dedo: { x, y, t, lastX, lastY, multi, dragItem }
  let pair = null; // dois dedos: posições do quadro anterior

  const touch = () => touchRef?.current || { mode: "camera" };
  const aim = (e) => {
    const r = el.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
  };
  const floorAt = (e) => (aim(e), raycaster.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null);
  const pickAt = (e) => {
    aim(e);
    const first = raycaster.intersectObjects([...pickableRacks(), ...furnitureMeshes(stage), ...drawnMeshes], true)[0]?.object;
    const out = {};
    let bin = null;
    let o = first;
    while (o && !o.userData.id) {
      if (o.userData.slotId && !out.slotId) {
        out.slotId = o.userData.slotId;
        bin = o;
      }
      if (o.userData.drawerId && !out.drawerId) out.drawerId = o.userData.drawerId;
      if (o.userData.toolId && !out.toolId) out.toolId = o.userData.toolId;
      o = o.parent;
    }
    if (state.drawerOpen && !out.toolId) out.toolId = drawer?.pick(raycaster) || undefined;
    if (o) return { ...out, bin, id: o.userData.id, kind: o.userData.kind || "kanban" };
    const floor = floorAt(e);
    return floor ? { floor } : null;
  };
  const bounds = () => hallBounds(layoutRef.current.hall);
  const panBy = (dx, dy) => {
    const d = panDelta(dx, dy, controls.angle, controls.radius, el.clientHeight || 800);
    rig.pan(d.dx, d.dz, bounds());
  };
  const pairNow = () => [...pointers.values()].slice(0, 2).map((p) => ({ x: p.x, y: p.y }));

  const onDown = (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    el.setPointerCapture?.(e.pointerId);
    rig.stop();
    if (pointers.size === 1) {
      const t = touch();
      const dragItem = t.mode === "move" && !!t.movingId && pickAt(e)?.id === t.movingId;
      if (dragItem) t.onDragStart?.(floorAt(e)); // onde o dedo pegou (o móvel não pula para o dedo)
      const toolDrag = !dragItem && t.mode === "camera" && state.drawerOpen && !deps.viewOnlyRef?.current && (aim(e), Boolean(drawer?.grab?.(raycaster)));
      start = { x: e.clientX, y: e.clientY, t: e.timeStamp, lastX: e.clientX, lastY: e.clientY, multi: false, dragItem, toolDrag, maxDist: 0 };
      return;
    }
    // segundo dedo: vira pinça/giro; o arrasto do móvel para onde está (sem soltar nele)
    if (start?.toolDrag) drawer.cancel?.(); // pinça no meio do arrasto: a ferramenta volta
    if (start) Object.assign(start, { multi: true, dragItem: false, toolDrag: false });
    pair = pairNow();
  };
  const onMove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      const next = pairNow();
      if (pair) {
        const g = twoFinger(pair, next);
        controls.radiusGoal = clampRadius(controls.radiusGoal * g.zoom, { maxRadius, closeUp: state.closeUp });
        controls.radius = controls.radiusGoal;
        controls.angleGoal -= g.rotate;
        controls.angle = controls.angleGoal;
        if (g.tilt) rig.tiltBy(g.tilt);
        if (g.pan.x || g.pan.y) panBy(g.pan.x, g.pan.y);
      }
      pair = next;
      return;
    }
    if (!start) return;
    start.maxDist = Math.max(start.maxDist || 0, Math.hypot(e.clientX - start.x, e.clientY - start.y));
    if (start.toolDrag) {
      aim(e);
      drawer.dragTo(raycaster);
    } else if (start.dragItem) {
      const p = floorAt(e);
      if (p) touch().onDragItem?.(p);
    } else if (start.multi || classifyTouch({ dx: e.clientX - start.x, dy: e.clientY - start.y, ms: 0, maxDist: start.maxDist }) === "drag") {
      panBy(e.clientX - start.lastX, e.clientY - start.lastY);
    }
    start.lastX = e.clientX;
    start.lastY = e.clientY;
  };
  const onUp = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
    if (pointers.size === 1) {
      // sobrou um dedo depois da pinça: continua deslizando dali, sem virar toque
      const [p] = pointers.values();
      start = { x: p.x, y: p.y, t: e.timeStamp, lastX: p.x, lastY: p.y, multi: true, dragItem: false };
      pair = null;
      return;
    }
    if (pointers.size > 1) return void (pair = pairNow());
    const s = start;
    start = null;
    pair = null;
    if (!s) return;
    if (s.dragItem) return void touch().onDragEnd?.();
    const placed = s.toolDrag && drawer.release(); // largou a ferramenta do quadro (sem mexer: segue como toque)
    if (placed) return void deps.onPlaceToolRef?.current?.(placed);
    if (s.multi || classifyTouch({ dx: e.clientX - s.x, dy: e.clientY - s.y, ms: e.timeStamp - s.t, maxDist: s.maxDist }) !== "tap") return;
    // rota: "escolher minha posição" — o toque no chão vira a localização
    if (deps.navRef?.current?.picking) {
      const p = floorAt(e);
      if (p) deps.navRef.current.onPick?.(p);
      return;
    }
    const t = touch();
    const got = pickAt(e);
    if (!got) return;
    // desenhando: o toque no chão vira ponto já na malha
    if ((t.mode === "draw" || t.mode === "preset") && got.floor) return t.onTap?.({ floor: snapPoint(got.floor.x, got.floor.z) });
    // caixa tocada sai da estante e mostra a etiqueta (de novo na mesma fecha; fora dela, fecha)
    if (t.mode === "camera") picking.hoverFx.open(got.bin && got.bin !== picking.hoverFx.opened() ? got.bin : null, performance.now());
    // dois toques no mesmo objeto: vista aproximada dele (o primeiro toque já selecionou)
    if (t.mode === "camera" && t.onDoubleTap && doubleTap(e) && got.id) return t.onDoubleTap(got);
    t.onTap?.(got);
  };
  const onDoubleClick = (e) => {
    const t = touch();
    const got = t.mode === "camera" && pickAt(e);
    if (got?.id) t.onDoubleTap?.(got);
  };
  const onCancel = (e) => {
    pointers.delete(e.pointerId);
    if (!pointers.size) start = pair = null;
  };
  // desenho no celular: o app pede os pontos (toque) e o contorno da estação pronta (centro da tela)
  const setPoints = (next) => {
    deps.draftRef.current = next;
    deps.setDraft(next);
    deps.setCursorWorld(next[next.length - 1] || null);
    picking.preview.refresh(next, null);
  };
  if (deps.drawRef) {
    deps.drawRef.current = {
      addPoint: (p) => setPoints([...deps.draftRef.current, p]),
      undoPoint: () => setPoints(deps.draftRef.current.slice(0, -1)),
      ghostAt: (p) => picking.showGhost(snapPoint(p.x, p.z)),
      hideGhost: () => (picking.ghost.visible = false),
    };
  }
  const onContextMenu = (e) => e.preventDefault();
  const listeners = [
    ["pointerdown", onDown],
    ["pointermove", onMove],
    ["pointerup", onUp],
    ["pointercancel", onCancel],
    ["contextmenu", onContextMenu],
    ["dblclick", onDoubleClick],
  ];
  listeners.forEach(([type, fn]) => el.addEventListener(type, fn));
  return () => {
    listeners.forEach(([type, fn]) => el.removeEventListener(type, fn));
    if (deps.drawRef) deps.drawRef.current = null;
  };
}
