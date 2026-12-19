import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { textTexture } from "../core/theme.js";
import { screenPose } from "./boxFlight.js";
import { BOX_VIEW } from "./boxFrame.js";
import { loadChestModel } from "./chestModel.js";
import { createToolboxView } from "./toolboxView.js";
import { toolPose } from "./toolPose.js";

// Liga a caixa de ferramentas (toolboxView) ao hangar:
//   - a ferramenta que está na caixa (ou voando de volta) some da gaveta ou do quadro; a separada
//     deixa o selo "Na sua caixa" no lugar. Revisto a cada quadro: a gaveta pode ser refeita;
//   - a gaveta ou o quadro não fica atrás da caixa: na tela larga vai para o vão ao lado dela (refit com
//     spot); na estreita a vista sobe (setInset);
//   - o toque na caixa é dela: ouvido antes da cena (captura no host) e não passa adiante;
//   - frente de uma gaveta fechada tocada: onDrawer(N);
//   - render(renderer): depois do quadro do hangar, por cima de tudo.
// A caixa só é montada na primeira vez que abre.

const SHAKE = { seconds: 0.4, angle: 0.12, turns: 4 };
const TAP_PX = 8;
const TAG_OFF = 0.06; // selo acima da superfície (m)

function tagSprite(key) {
  const material = new THREE.SpriteMaterial({ map: textTexture("Na sua caixa", { width: 320, height: 64, bg: "#a35a00", font: "700 34px Inter, system-ui, sans-serif" }), depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.125, 0.025, 1); // cabe entre duas ferramentas vizinhas
  sprite.renderOrder = 10;
  sprite.raycast = () => {};
  sprite.userData.boxTag = key;
  return sprite;
}

function roomReflection(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const target = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  return target;
}

export function createToolboxControl(stage, { onTap, onDrawer, setInset = () => {}, refit = () => {}, models }) {
  const { host, scene, camera } = stage;
  let view = null;
  let env = null; // sala clara refletida nos metais da caixa
  loadChestModel(); // já fica pronta para a primeira vez que abrir
  let state = null;
  let hidden = new Set(); // modelos escondidos na gaveta ou no quadro
  const tags = new Map(); // key -> selo
  let shaking = null; // { ref, t }
  let shakeN = 0;
  let inset = 0;
  let covers = "0"; // o que a caixa vai cobrir quando parar
  let size = "";

  const poseOf = (ref) => {
    const p = toolPose(stage, ref);
    return p && screenPose(p, camera, view.camera, BOX_VIEW.distance);
  };
  function sync(next) {
    state = next;
    if (!view && next.view !== "fechada") view = createToolboxView({ models, reducedMotion: stage.reducedMotion });
    if (next.shake && next.shake.n !== shakeN) {
      if (shaking) settle();
      shakeN = next.shake.n;
      if (!stage.reducedMotion) shaking = { ref: next.shake.ref, t: 0 };
    }
    fitScreen();
    view?.sync(next, { poseOf });
  }
  function fitScreen() {
    const now = host.clientWidth + "x" + host.clientHeight;
    if (!view || now === size || !host.clientWidth || !host.clientHeight) return;
    size = now;
    view.resize(host.clientWidth, host.clientHeight);
  }

  const dropTag = (key) => {
    const tag = tags.get(key);
    scene.remove(tag);
    tag.material.map?.dispose();
    tag.material.dispose();
    tags.delete(key);
  };
  function dressDrawers() {
    const inBox = state.items.map((i) => i.ref);
    const next = new Set();
    for (const ref of [...inBox, ...(view?.homing() || [])]) {
      const model = toolPose(stage, ref)?.object;
      if (model) next.add(model);
    }
    hidden.forEach((m) => !next.has(m) && (m.visible = true));
    next.forEach((m) => (m.visible = false));
    hidden = next;
    const apart = new Map(state.items.filter((i) => i.state === "separada").map((i) => [i.key, i.ref]));
    [...tags.keys()].forEach((key) => !apart.has(key) && dropTag(key));
    for (const [key, ref] of apart) {
      const p = toolPose(stage, ref);
      if (!tags.has(key)) tags.set(key, scene.add(tagSprite(key)).children.at(-1));
      const tag = tags.get(key);
      tag.visible = Boolean(p?.exact); // gaveta fechada: sem selo no ar
      if (tag.visible) tag.position.copy(p.position).add(new THREE.Vector3(0, TAG_OFF, 0).applyQuaternion(p.quaternion));
    }
  }
  const settle = () => {
    const model = toolPose(stage, shaking.ref)?.object;
    if (model) model.rotation.y = 0;
    shaking = null;
  };
  function shakeStep(dt) {
    shaking.t += dt / SHAKE.seconds;
    if (shaking.t >= 1) return settle();
    const model = toolPose(stage, shaking.ref)?.object;
    if (model) model.rotation.y = Math.sin(shaking.t * Math.PI * 2 * SHAKE.turns) * SHAKE.angle * (1 - shaking.t);
  }

  function update(dt) {
    if (!state) return;
    fitScreen();
    if (view?.active() || state.items.length) view?.update(dt);
    if (state.items.length || hidden.size || tags.size) dressDrawers();
    if (shaking) shakeStep(dt);
    const base = state.view === "fechada" ? 0 : state.barPx;
    const { topPx, spot } = view?.frame() ?? { topPx: 0, spot: null };
    const px = spot ? 0 : Math.round(state.view === "faixa" || !view ? base : base + (topPx - base) * view.reveal());
    if (px !== inset) setInset((inset = px));
    const up = state.view === "aberta" && view;
    const goal = spot ? 0 : up ? Math.round(topPx) : base;
    const free = up ? spot : null;
    const key = goal + (free ? `|${Math.round(free.x)}|${Math.round(free.w)}` : "");
    if (key !== covers) {
      covers = key;
      if (host.clientWidth > host.clientHeight) refit(goal, free); // gaveta ou quadro na tela: cabe ao lado ou acima da caixa (em pé, subir basta)
    }
  }

  // toque: acertou a caixa, é dela (a cena embaixo não recebe)
  const ndc = new THREE.Vector2();
  const hit = (e) => {
    if (!view || state?.view === "fechada") return null;
    const r = host.getBoundingClientRect();
    return view.pick(ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1));
  };
  let press = null; // { id, x, y, key }
  const onDown = (e) => {
    if (press) return e.stopPropagation(); // segundo dedo durante o toque na caixa
    const key = hit(e);
    if (!key) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, key };
    e.stopPropagation();
  };
  const onUp = (e) => {
    if (!press || e.pointerId !== press.id) return;
    const { x, y, key } = press;
    press = null;
    e.stopPropagation();
    if (key === "caixa" || Math.hypot(e.clientX - x, e.clientY - y) >= TAP_PX) return;
    if (key.startsWith("gaveta:")) onDrawer?.(Number(key.slice(7)));
    else onTap?.(key);
  };
  const onCancel = (e) => press?.id === e.pointerId && (press = null);
  const onMove = (e) => {
    if (press) return e.stopPropagation();
    if (e.buttons) return; // arrastando a cena: segue com ela
    const key = hit(e);
    if (!key) return;
    e.stopPropagation();
    stage.renderer.domElement.style.cursor = key === "caixa" ? "default" : "pointer";
  };
  const onDouble = (e) => view && state?.view !== "fechada" && e.stopPropagation(); // dois toques rápidos não voam a câmera
  const listeners = [["pointerdown", onDown], ["pointerup", onUp], ["pointercancel", onCancel], ["pointermove", onMove], ["dblclick", onDouble]];
  listeners.forEach(([type, fn]) => host.addEventListener(type, fn, true));

  return {
    sync,
    update,
    view: () => view,
    render(renderer) {
      if (!view?.active()) return;
      if (view.needsEnvironment()) view.setEnvironment((env = roomReflection(renderer)).texture);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(view.scene, view.camera);
      renderer.autoClear = auto;
    },
    dispose() {
      listeners.forEach(([type, fn]) => host.removeEventListener(type, fn, true));
      hidden.forEach((m) => (m.visible = true));
      hidden.clear();
      [...tags.keys()].forEach(dropTag);
      view?.dispose();
      env?.dispose();
      view = null;
      state = null;
    },
  };
}
