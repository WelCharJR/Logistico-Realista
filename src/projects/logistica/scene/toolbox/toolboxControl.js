import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { textTexture } from "../core/theme.js";
import { CART, cartSpot } from "../../domain/tools/cartSpot.js";
import { LID } from "../../domain/tools/toolbox.js";
import { loadChestModel } from "./chestModel.js";
import { createToolboxView } from "./toolboxView.js";
import { toolPose } from "./toolPose.js";

// Liga a caixa de ferramentas (toolboxView) ao hangar:
//   - a ferramenta que está na caixa (ou voando de volta) some da gaveta ou do quadro; a separada
//     deixa o selo "Na sua caixa" no lugar. Revisto a cada quadro: a gaveta pode ser refeita;
//   - o carrinho para ao lado do gaveteiro ou quadro em uso (cabinetOf; cartSpot.js) e a câmera mostra
//     os dois; devolvendo, com a caixa aberta no celular ou tocando nela, chega perto da caixa (refit);
//   - no celular a vista sobe o tamanho da barra (setInset);
//   - o toque na caixa é dela: ouvido antes da cena (captura no host) e não passa adiante;
//   - frente de uma gaveta (ou a tampa: LID) tocada: onDrawer(N);
// A caixa só é montada na primeira vez que abre.

const SHAKE = { seconds: 0.4, angle: 0.12, turns: 4 };
const TAP_PX = 8;
const CARD_SCREEN = 900; // tela de PC (px)
const AHEAD = { x: 0, z: 0 }; // sem gaveteiro em uso: o carrinho para no ponto que a câmera mira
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

export function createToolboxControl(stage, { onTap, onDrawer, setInset = () => {}, refit = () => {}, models, layoutRef = { current: {} }, cabinetOf = () => null, lookAt = () => ({ ...AHEAD, angle: 0 }) }) {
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
  let home = null; // gaveteiro em uso (o último, se nenhum está escolhido)
  let spot = null; // cartSpot: onde o carrinho está
  let spotKey = null;
  let zoomed = false; // tocou no corpo da caixa: a câmera chegou perto
  let asked = null; // o último pedido à câmera

  const poseOf = (ref) => toolPose(stage, ref);
  function sync(next) {
    if (state?.view !== next.view || state?.mode !== next.mode) zoomed = false;
    state = next;
    if (!view && next.view !== "fechada") view = open();
    if (next.shake && next.shake.n !== shakeN) {
      if (shaking) settle();
      shakeN = next.shake.n;
      if (!stage.reducedMotion) shaking = { ref: next.shake.ref, t: 0 };
    }
    if (view) settleCart(), view.sync(next, { poseOf });
  }
  function open() {
    const v = createToolboxView({ models, reducedMotion: stage.reducedMotion });
    scene.add(v.root);
    return v;
  }
  // leva o carrinho para o lado do gaveteiro em uso
  function settleCart() {
    if (state.view === "fechada") return;
    home = cabinetOf() ?? home ?? state.items[0]?.ref.cabinetId ?? null;
    const cabinet = (layoutRef.current.cabinets || []).find((c) => c.id === home);
    const key = cabinet ? [home, cabinet.x, cabinet.z, cabinet.rotation].join() : "livre";
    if (key === spotKey) return;
    spotKey = key;
    if (cabinet) spot = cartSpot(layoutRef.current, cabinet);
    else {
      const { x, z, angle } = lookAt();
      spot = { x, z, rotation: THREE.MathUtils.radToDeg(angle), pair: { x, z, w: CART.halfX * 2 } };
    }
    view.place(spot);
  }
  // o que a câmera deve mostrar: null (caixa fechada), o conjunto (pair) ou a caixa de perto (near)
  function frame() {
    const open = state.view !== "fechada";
    const tall = host.clientWidth < host.clientHeight;
    const near = open && (zoomed || state.mode === "devolver" || (tall && state.view === "aberta"));
    const y = CART.h + (state.tray === LID ? 0.28 : 0.15); // a tampa aberta sobe: a câmera também
    const key = open ? [spotKey, near && y, host.clientWidth, host.clientHeight].join("|") : null;
    if (key === asked) return;
    asked = key;
    const angle = THREE.MathUtils.degToRad(spot?.rotation || 0);
    refit(open ? { angle, pair: spot.pair, near: near ? { x: spot.x + Math.sin(angle) * 0.2, z: spot.z + Math.cos(angle) * 0.2, y, w: CART.halfX * 2 } : null } : null);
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
    if (view) settleCart();
    if (view?.active() || state.items.length) view?.update(dt);
    if (state.items.length || hidden.size || tags.size) dressDrawers();
    if (shaking) shakeStep(dt);
    const px = state.view === "fechada" || host.clientWidth > CARD_SCREEN ? 0 : Math.round(state.barPx || 0); // no PC a barra de cima compensa a de baixo
    if (px !== inset) setInset((inset = px));
    if (view) frame();
  }

  // toque: acertou a caixa, é dela (a cena embaixo não recebe)
  const ndc = new THREE.Vector2();
  const hit = (e) => {
    if (!view || state?.view === "fechada") return null;
    const r = host.getBoundingClientRect();
    return view.pick(ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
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
    if (Math.hypot(e.clientX - x, e.clientY - y) >= TAP_PX) return;
    if (key === "caixa") zoomed = !zoomed;
    else if (key.startsWith("gaveta:")) onDrawer?.(Number(key.slice(7)));
    else onTap?.(key);
  };
  const onCancel = (e) => press?.id === e.pointerId && (press = null);
  const onMove = (e) => {
    if (press) return e.stopPropagation();
    if (e.buttons) return; // arrastando a cena: segue com ela
    const key = hit(e);
    if (!key) return;
    e.stopPropagation();
    stage.renderer.domElement.style.cursor = "pointer";
  };
  const onDouble = (e) => view && state?.view !== "fechada" && e.stopPropagation(); // dois toques rápidos não voam a câmera
  const listeners = [["pointerdown", onDown], ["pointerup", onUp], ["pointercancel", onCancel], ["pointermove", onMove], ["dblclick", onDouble]];
  listeners.forEach(([type, fn]) => host.addEventListener(type, fn, true));

  return {
    sync,
    update,
    view: () => view,
    // antes do primeiro desenho dela: o reflexo dos metais
    render(renderer) {
      if (view?.active() && view.needsEnvironment()) view.setEnvironment((env = roomReflection(renderer)).texture);
    },
    dispose() {
      listeners.forEach(([type, fn]) => host.removeEventListener(type, fn, true));
      hidden.forEach((m) => (m.visible = true));
      hidden.clear();
      [...tags.keys()].forEach(dropTag);
      if (view) scene.remove(view.root);
      view?.dispose();
      env?.dispose();
      view = null;
      state = null;
    },
  };
}
