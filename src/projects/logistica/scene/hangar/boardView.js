import * as THREE from "three";
import { BOARD } from "../../domain/tools/cabinet.js";
import { areaSize, boardSpots, fitsAt } from "../../domain/tools/drawerLayout.js";
import { isKnownType } from "../../domain/tools/toolTypes.js";
import { COLORS, textTexture } from "../core/theme.js";
import { markStampSlot, stepLid } from "../tools/stampCase.js";
import { createSwing, nudgeSwing, stepSwing } from "../motion/swingMotion.js";
import { HANG } from "./boardTools.js";
import { FACE, SHELF } from "./buildBoard.js";

// Quadro de ferramentas "aberto" (a área escolhida, como a gaveta aberta do gaveteiro): as ferramentas
// já estão à vista (boardTools.js), aqui só entram os selos (código da escolhida, "Falta" nas que
// estão fora, código sob o mouse) e a ferramenta sob o mouse se afasta um pouco do quadro.
// Mesma interface da vista de gaveta: open, close, highlight, hover, setData, pick, update; e o
// arrasto da ferramenta pela área: grab(raio) (true se pegou uma), dragTo(raio), release() devolve
// { cabinetId, drawerId, toolId, at, ok } (ou null se nem saiu do lugar); cancel() devolve ao lugar.
// Na face, cada ferramenta balança como pêndulo presa pelo alto (swingMotion): no arrasto ela fica
// para trás e balança ao parar, e o mouse passando dá um empurrãozinho.

const TILT = THREE.MathUtils.degToRad(BOARD.tilt);

function label(text, bg) {
  const material = new THREE.SpriteMaterial({ map: textTexture(text, { width: 256, height: 64, bg, font: "700 34px Inter, system-ui, sans-serif" }), depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.16, 0.04, 1);
  sprite.renderOrder = 10;
  sprite.raycast = () => {};
  return sprite;
}

// ponto de vista: de frente para o meio da face do quadro; na prateleira (embaixo da parte
// inclinada) a câmera olha por trás (back = true)
export function boardFocus(group, drawerId = "quadro") {
  const v = BOARD.area.quadro.d / 2;
  const local = drawerId === "prateleira" ? new THREE.Vector3(0, SHELF.y, SHELF.z) : new THREE.Vector3(0, FACE.y0 + Math.cos(TILT) * v, -Math.sin(TILT) * v);
  const p = group.localToWorld(local);
  return { x: p.x, y: p.y, z: p.z, back: drawerId === "prateleira" };
}

export function createBoardView(stage, { reducedMotion = false } = {}) {
  let current = null; // { group, area, cabinet, data, spots }
  let marks = [];
  let highlighted = null;
  let liftId = null;
  let hoverTag = null;
  const drop = (m) => {
    m.parent?.remove(m);
    m.material.map?.dispose();
    m.material.dispose();
  };
  const clearHover = () => hoverTag && (drop(hoverTag), (hoverTag = null));
  const spotOf = (id) => current?.spots.find((s) => s.toolId === id);
  // posição do selo na área: na face, acima da ferramenta; na prateleira, em cima dela
  const at = (s, up = 0) => (current.data.depth === "quadro" ? new THREE.Vector3(s.x, BOARD.area.quadro.d / 2 - s.z + up, 0.1) : new THREE.Vector3(s.x, 0.12 + up, s.z));
  const addMark = (m, s, up) => (m.position.copy(at(s, up)), current.area.add(m), marks.push(m), m);
  const paint = (id) => {
    highlighted = id;
    marks.forEach(drop);
    marks = [];
    if (!current) return;
    for (const t of current.data.tools) {
      const s = spotOf(t.id);
      if (!s) continue;
      if (t.out) addMark(label("Falta", "#e5484d"), s, 0);
      else if (!isKnownType(t.type) && t.id !== id) addMark(label(t.code || t.id, "#5d6778"), s, 0);
      if (t.id === id && !t.out) addMark(label(t.code || t.id, COLORS.blue), s, 0).userData.codeTag = true; // some com uma posição da caixa de estampos escolhida
    }
  };
  const setFlag = (v) => stage.state && (stage.state.drawerOpen = v);
  const pivots = () => current?.area.getObjectByName("conteudo")?.children.filter((o) => o.userData.toolModel) ?? [];
  // arrasto: o raio no plano da área (na face z = 0, na prateleira y = 0), em coordenadas da área
  let drag = null;
  const localRay = new THREE.Ray();
  const onArea = (raycaster) => {
    const face = current.data.depth === "quadro";
    localRay.copy(raycaster.ray).applyMatrix4(current.area.matrixWorld.clone().invert());
    const plane = new THREE.Plane(face ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), 0);
    return localRay.intersectPlane(plane, new THREE.Vector3());
  };
  // balanço: por ferramenta (não no pivô, que é refeito quando o lugar novo é salvo)
  const swings = new Map();
  const hangOf = (id) => (spotOf(id)?.d ?? 0.2) * 0.4; // do ponto de cima até o meio
  const still = (p) => (p.position.copy(p.userData.base), (p.rotation.z = 0));
  const putBack = (d) => d.parts.forEach((p, i) => p.position.copy(d.starts[i]));

  return {
    open(group, cabinet, drawerId) {
      const area = group.userData.drawers.find((a) => a.userData.drawerId === drawerId);
      const data = cabinet.drawers.find((d) => d.id === drawerId);
      if (!area || !data) return;
      clearHover();
      pivots().forEach(still); // a área de antes
      swings.clear();
      current = { group, area, cabinet, data, spots: boardSpots(data).spots };
      setFlag(true);
      paint(null);
    },
    close() {
      if (drag) putBack(drag), (drag = null);
      clearHover();
      pivots().forEach(still);
      swings.clear();
      marks.forEach(drop);
      marks = [];
      current = null;
      liftId = null;
      setFlag(false);
    },
    isOpen: () => Boolean(current),
    highlight: (id) => (id && hoverTag?.userData.toolId === id && clearHover(), paint(id)),
    hover(id) {
      if (current && id && id !== liftId && !reducedMotion && current.data.depth === "quadro") {
        if (!swings.has(id)) swings.set(id, createSwing());
        nudgeSwing(swings.get(id));
      }
      liftId = current ? id : null;
      if (!current || id === highlighted) id = null;
      if ((hoverTag?.userData.toolId ?? null) === id) return;
      clearHover();
      const t = id && current.data.tools.find((x) => x.id === id);
      const s = t && spotOf(id);
      if (!s) return;
      hoverTag = label(t.code || t.id, "#1f2937");
      hoverTag.userData.toolId = id;
      hoverTag.position.copy(at(s, t.out ? 0.05 : 0));
      current.area.add(hoverTag);
    },
    setData(cabinet) {
      if (!current) return;
      const data = cabinet.drawers.find((d) => d.id === current.data.id);
      if (data) Object.assign(current, { cabinet, data, spots: boardSpots(data).spots }), paint(highlighted);
    },
    grab(raycaster) {
      if (!current) return false;
      const toolId = this.pick(raycaster);
      const s = toolId && spotOf(toolId);
      const at = s && onArea(raycaster);
      if (!at) return false;
      const parts = current.area.getObjectByName("conteudo").children.filter((o) => o.userData.toolId === toolId);
      drag = { toolId, s, at, parts, starts: parts.map((p) => (p.userData.base ?? p.position).clone()), spot: { x: s.x, z: s.z } };
      return true;
    },
    dragTo(raycaster) {
      const p = drag && current && onArea(raycaster);
      if (!p) return;
      const face = current.data.depth === "quadro";
      const { w, d } = areaSize(current.data.depth);
      const lim = (v, half) => Math.max(-half, Math.min(half, v));
      const { s } = drag;
      // z da área: na face cresce para baixo (o y da face cresce para cima)
      const x = lim(s.x + p.x - drag.at.x, w / 2 - 0.03 - s.w / 2);
      const z = lim(s.z + (face ? drag.at.y - p.y : p.z - drag.at.z), d / 2 - 0.03 - s.d / 2);
      drag.spot = { x, z };
      const move = face ? new THREE.Vector3(x - s.x, s.z - z, 0) : new THREE.Vector3(x - s.x, 0, z - s.z);
      drag.parts.forEach((part, i) => {
        part.position.copy(drag.starts[i]).add(move);
        if (part.userData.base) part.userData.base.copy(part.position).setComponent(face ? 2 : 1, drag.starts[i].getComponent(face ? 2 : 1));
      });
      if (!drag.moved) (drag.moved = true), clearHover(), marks.forEach(drop), (marks = []);
    },
    release() {
      const d = drag;
      drag = null;
      if (!d || !current) return null;
      const moved = Math.hypot(d.spot.x - d.s.x, d.spot.z - d.s.z) >= 0.005;
      const ok = moved && fitsAt(current.data, d.toolId, d.spot);
      if (!ok) d.parts.forEach((p, i) => p.userData.base && p.userData.base.copy(d.starts[i])), putBack(d), paint(highlighted);
      return moved ? { cabinetId: current.cabinet.id, drawerId: current.data.id, toolId: d.toolId, at: d.spot, ok } : null;
    },
    cancel() {
      if (drag) drag.parts.forEach((p, i) => p.userData.base && p.userData.base.copy(drag.starts[i])), putBack(drag), (drag = null), paint(highlighted);
    },
    // onde a ferramenta está no mundo (null se o modelo ainda não chegou)
    toolPoint(toolId) {
      const p = pivots().find((o) => o.userData.toolId === toolId);
      return p ? p.getWorldPosition(new THREE.Vector3()) : null;
    },
    pick(raycaster) {
      if (!current) return null;
      for (const hit of raycaster.intersectObject(current.area, true)) {
        let o = hit.object;
        while (o && !o.userData.toolId && o !== current.area) o = o.parent;
        if (o?.userData.toolId) return o.userData.toolId;
      }
      return null;
    },
    update(dt) {
      if (!current) return;
      for (const m of marks) if (m.userData.codeTag) m.visible = !stage.stampSlot;
      const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 25);
      const face = current.data.depth === "quadro";
      for (const p of pivots()) {
        const up = p.userData.toolId === liftId ? HANG.lift : 0;
        const target = p.userData.base;
        if (face) p.position.z += (target.z + up - p.position.z) * k;
        else p.position.y += (target.y + up - p.position.y) * k;
        if (face && !reducedMotion) {
          const id = p.userData.toolId;
          if (!swings.has(id)) swings.set(id, createSwing());
          const L = hangOf(id);
          const a = stepSwing(swings.get(id), target.x, L, dt);
          // gira em volta do ponto de cima: no plano do quadro (z da área), depois do deitar em x
          p.rotation.order = "ZXY";
          p.rotation.z = a;
          p.position.x = target.x + L * Math.sin(a);
          p.position.y = target.y + L * (1 - Math.cos(a));
        }
        if (!p.userData.lid) continue;
        stepLid(p.userData.lid, p.userData.toolId === liftId || p.userData.toolId === highlighted, k);
        markStampSlot(p, p.userData.toolId === highlighted ? stage.stampSlot : null, dt, reducedMotion); // posição escolhida no cartão: marca e estampo puxado
      }
    },
  };
}
