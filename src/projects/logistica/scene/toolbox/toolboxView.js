import * as THREE from "three";
import { BADGES } from "../../domain/tools/badges.js";
import { BOX_DRAWERS, LID } from "../../domain/tools/toolbox.js";
import { isSetCase } from "../../domain/tools/rivetSets.js";
import { toolSize } from "../../domain/tools/toolTypes.js";
import { dressStampCase } from "../tools/stampCase.js";
import { loadStampModels } from "../tools/stampModels.js";
import { fitScale } from "../tools/toolFit.js";
import { toolSilhouette } from "../tools/toolSilhouette.js";
import { FLIGHT, flightPose } from "./boxFlight.js";
import { buildCart } from "./buildCart.js";
import { buildToolChest } from "./buildToolChest.js";
import { CART } from "../../domain/tools/cartSpot.js";
import { chestModel, loadChestModel, modelFits } from "./chestModel.js";
import { FOAM_H, createDrawerFoam } from "./drawerFoam.js";

// A caixa de ferramentas no hangar, num carrinho ao lado do gaveteiro ou do quadro (place), com
// gavetas. root entra na cena do hangar sem mover: tudo dentro dele está em metros do hangar. Uma só fica aberta (a tray); as outras mostram a frente, com a
// contagem. O compartimento da tampa é mais uma delas (LID). Cada ferramenta é um objeto só, solto na cena: ou está no lugar dela na gaveta, ou voando
// para lá, ou voltando para o gaveteiro (home). Um alvo novo no meio do voo parte de onde ela está. A
// "devolvendo" (going) já sai para o gaveteiro, mas só pousa quando deixa a lista (registro feito); se
// continuar com a pessoa, volta para a gaveta da caixa.
//   sync(state, { poseOf }): state = { view, items, spots, tray, latched, badges };
//   poseOf(ref) = pose da ferramenta no gaveteiro (toolPose.js). Com a
//   caixa fechada (ou na primeira vez, cena refeita) os itens entram e saem sem voo.
//   latched: todas as gavetas fechadas e as travas batidas; badges: conta das chapinhas (badgeUse).

const DRAWER = { seconds: 0.35, lid: 0.5, latch: 0.15 };
const CART_MOVE = 0.6; // de um gaveteiro para outro (s)
const POP = 0.85; // tamanho com que o carrinho começa a aparecer
const RAISED = 0.02; // a marcada para devolver fica um pouco levantada
const WAIT = { lift: 0.06, land: 0.15 }; // a "devolvendo" espera o registro acima do lugar dela; registrada, desce (s)
const toward = (v, goal, step) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));
const smooth = (t) => t * t * (3 - 2 * t);

export function createToolboxView({ models, reducedMotion = false }) {
  const scene = new THREE.Group(); // root
  scene.name = "toolbox";
  const cart = buildCart();
  cart.group.visible = false;
  scene.add(cart.group);
  let chest = null;
  let opens = new Map(); // gaveta (ou LID) -> abertura (0 a 1)
  let latchT = 0;
  const foams = new Map(); // gaveta -> espuma

  const entries = new Map(); // key -> { wrap, holder, spot, state, ref, home, flight }
  const outlines = new Map(); // "tipo|medidas" -> contorno
  const ray = new THREE.Raycaster();
  let state = null;
  let poseOf = () => null;
  let move = null; // { from, to, t } lugar do carrinho: { x, z, rotation }
  let shown = 0; // 0 fora da cena, 1 à vista
  let alive = true;
  let env = null; // reflexo dos metais da caixa
  loadChestModel().then(() => alive && state && fitChest());

  const currentPose = (e) => ({ position: e.wrap.position.clone(), quaternion: e.wrap.quaternion.clone(), scale: e.wrap.scale.x });
  const drop = (key) => (scene.remove(entries.get(key).wrap), entries.delete(key));

  function add(item, spot) {
    const wrap = new THREE.Group();
    wrap.userData.boxKey = item.key;
    wrap.visible = false;
    scene.add(wrap);
    const e = { wrap, holder: null, outline: null, spot, state: item.state, ref: item.ref, sig: sigOf(item.tool), home: false, going: false, lift: 0, flight: null };
    entries.set(item.key, e);
    const t = item.tool;
    Promise.all([models.get(t.type || "desconhecida"), isSetCase(t.type) ? loadStampModels() : null]).then(([model]) => {
      if (!alive || entries.get(item.key) !== e) return;
      const scale = fitScale(model.userData.natural, toolSize(t));
      const k = e.sig + "|" + scale.join("|");
      if (!outlines.has(k)) outlines.set(k, toolSilhouette(model, scale));
      e.outline = outlines.get(k);
      if (isSetCase(t.type)) dressStampCase(model, t);
      e.holder = new THREE.Group();
      e.holder.add(model);
      e.holder.scale.set(...scale);
      wrap.add(e.holder);
    }, () => {});
    return e;
  }
  const sigOf = (t) => [t.type, t.size, JSON.stringify(t.stamps ?? null)].join("|");

  function sync(next, opts) {
    const still = reducedMotion || !state || state.view === "fechada";
    state = next;
    poseOf = opts.poseOf;
    fitChest();
    const wanted = new Set();
    let wave = 0;
    let back = 0;
    for (const item of next.items) {
      const spot = next.spots.get(item.key);
      if (!spot) continue;
      wanted.add(item.key);
      let e = entries.get(item.key);
      if (e && e.sig !== sigOf(item.tool)) drop(item.key), (e = null);
      if (!e) {
        e = add(item, spot);
        const from = still ? null : poseOf(item.ref);
        if (from) e.flight = { from, t: 0, wait: wave++ * FLIGHT.stagger };
      } else if (e.home) Object.assign(e, { home: false, flight: { from: currentPose(e), t: 0, wait: 0 } });
      const going = item.state === "devolvendo" && (e.going || Boolean(!still && e.holder && poseOf(e.ref)));
      if (going !== e.going) Object.assign(e, { going, lift: going ? 1 : 0, flight: still ? null : { from: currentPose(e), t: 0, wait: going ? back++ * FLIGHT.stagger : 0 } });
      Object.assign(e, { spot, state: item.state });
    }
    for (const [key, e] of entries) {
      if (wanted.has(key) || e.home) continue;
      if (still || !e.holder || !poseOf(e.ref)) drop(key);
      else if (e.going) Object.assign(e, { home: true, going: false }); // registrada: termina o voo e pousa
      else Object.assign(e, { home: true, flight: { from: currentPose(e), t: 0, wait: back++ * FLIGHT.stagger } });
    }
  }

  // quantas gavetas as ferramentas pedem; mudou (ou o modelo chegou), a caixa é refeita com as mesmas abertas e espumas
  function fitChest() {
    const trays = [...state.spots.values()].map((s) => s.tray);
    const need = Math.max(BOX_DRAWERS, ...trays.map((t) => t + 1));
    const model = modelFits(need) ? chestModel() : null;
    if (chest?.drawers.length !== need || chest.model !== model) {
      const old = chest;
      chest = buildToolChest({ drawers: need, model });
      if (env) chest.setEnvironment(env);
      chest.group.visible = false;
      scene.add(chest.group);
      opens = new Map([LID, ...chest.drawers.keys()].map((i) => [i, opens.get(i) || 0]));
      for (const [i, foam] of foams) {
        if (chest.content(i)) chest.content(i).add(foam.group);
        else foam.dispose(), foams.delete(i);
      }
      if (old) scene.remove(old.group), old.dispose();
    }
    chest.setCounts(chest.drawers.map((_, i) => trays.filter((t) => t === i).length), trays.filter((t) => t === LID).length);
    const { own = 0, used = 0 } = state.badges || {};
    const mine = Math.min(own, used);
    chest.setBadges({ free: BADGES - used, drafts: used - mine, mine });
  }

  // Uma gaveta por vez: a nova só começa a sair com a outra já a meio caminho de volta.
  function moveDrawers(dt) {
    const target = state.latched ? -1 : state.tray;
    const blocked = [...opens].some(([i, t]) => i !== target && t > 0.5);
    for (const [i, t] of opens) {
      const goal = i !== target ? 0 : blocked ? t : 1;
      opens.set(i, reducedMotion ? Number(i === target) : toward(t, goal, dt / (i === LID ? DRAWER.lid : DRAWER.seconds)));
      chest.setOpen(i, smooth(opens.get(i)));
    }
    const shut = state.latched && [...opens.values()].every((t) => t === 0) ? 1 : 0;
    latchT = reducedMotion ? shut : toward(latchT, shut, dt / DRAWER.latch);
    chest.setLatch(smooth(latchT));
  }

  // espuma das gavetas à mostra
  function dressFoams() {
    opens.forEach((t, i) => {
      if (t > 0 && !foams.has(i)) foams.set(i, createDrawerFoam()), chest.content(i).add(foams.get(i).group);
      const foam = foams.get(i);
      if (!foam) return;
      foam.group.visible = t > 0;
      if (t > 0) foam.dress([...entries].filter(([, e]) => !e.home && e.spot.tray === i));
    });
  }

  const inSight = (o) => !o || (o.visible && inSight(o.parent));
  const slotPose = (e) => {
    const content = chest.content(e.spot.tray);
    const y = (e.floorY ?? FOAM_H) + (e.state === "marcada" ? RAISED : 0);
    return { position: content.localToWorld(new THREE.Vector3(e.spot.x, y, e.spot.z)), quaternion: content.getWorldQuaternion(new THREE.Quaternion()), scale: chest.group.scale.x };
  };

  const goal = () => (!state || state.view === "fechada" ? 0 : 1);
  const flying = () => [...entries.values()].some((e) => e.flight || e.going || e.home);

  function update(dt) {
    if (!state || !move) return;
    shown = reducedMotion ? goal() : toward(shown, goal(), dt / FLIGHT.reveal);
    moveDrawers(dt);
    move.t = Math.min(1, move.t + dt / CART_MOVE);
    const { from, to } = move;
    const k = smooth(move.t);
    const size = POP + (1 - POP) * smooth(shown);
    for (const [g, y] of [[cart.group, 0], [chest.group, CART.h * size]]) {
      g.visible = shown > 0;
      g.position.set(from.x + (to.x - from.x) * k, y, from.z + (to.z - from.z) * k);
      g.rotation.y = THREE.MathUtils.degToRad(to.rotation);
      g.scale.setScalar(size);
      g.updateMatrixWorld(true);
    }
    dressFoams();
    for (const [key, e] of entries) {
      let pose = e.home || e.going ? poseOf(e.ref) : slotPose(e);
      if (!pose && e.going) Object.assign(e, { going: false, lift: 0, flight: null }), (pose = slotPose(e)); // o gaveteiro sumiu: espera na caixa
      if (!pose) {
        drop(key); // o gaveteiro sumiu no meio da volta
        continue;
      }
      if (e.home) e.lift = Math.max(0, e.lift - dt / WAIT.land);
      if (e.lift) pose = { ...pose, position: pose.position.clone().setY(pose.position.y + WAIT.lift * smooth(e.lift)) };
      if (e.flight && e.holder) {
        const step = Math.max(0, dt - e.flight.wait);
        e.flight.wait = Math.max(0, e.flight.wait - dt);
        e.flight.t = Math.min(1, e.flight.t + step / FLIGHT.seconds);
        pose = flightPose(e.flight.from, pose, e.flight.t);
        if (e.flight.t >= 1) e.flight = null;
      }
      if (e.home && !e.flight && !e.lift) {
        drop(key);
        continue;
      }
      e.wrap.position.copy(pose.position);
      e.wrap.quaternion.copy(pose.quaternion);
      e.wrap.scale.setScalar(pose.scale);
      e.wrap.visible = Boolean(e.holder) && (Boolean(e.flight) || e.going || e.home || (shown > 0 && opens.get(e.spot.tray) > 0));
    }
  }

  return {
    root: scene,
    // lugar do carrinho; à vista, ele vai até lá; fora da cena, já aparece lá
    place(to) {
      const at = chest?.group.position;
      move = { from: at && shown > 0 && !reducedMotion ? { x: at.x, z: at.z } : to, to, t: 0 };
    },
    needsEnvironment: () => !env && Boolean(chest?.model), // só o modelo do Blender tem metal de verdade
    setEnvironment: (texture) => ((env = texture), chest?.setEnvironment(texture)),
    sync,
    update,
    active: () => shown > 0 || goal() > 0 || flying(),
    reveal: () => shown,
    // ferramentas voltando para a gaveta (o modelo de lá fica escondido até elas pousarem)
    homing: () => [...entries.values()].filter((e) => e.home).map((e) => e.ref),
    slotPoint: (key) => slotPose(entries.get(key)).position,
    // chave da ferramenta (ou do recorte) no ponto da tela, "gaveta:N" na frente de uma gaveta (LID na tampa),
    // "caixa" no resto dela e no carrinho, null fora
    pick(ndc, camera) {
      if (shown < 0.5) return null;
      scene.updateMatrixWorld(true);
      ray.setFromCamera(ndc, camera);
      const targets = [chest.group, cart.group, ...[...entries.values()].filter((e) => e.wrap.visible && !e.home && !e.going).map((e) => e.wrap)];
      const hit = ray.intersectObjects(targets, true).find((i) => inSight(i.object)); // o raio do Three acerta também o escondido
      if (!hit) return null;
      let o = hit.object;
      while (o && !o.userData.boxKey && !o.userData.hole && o.userData.drawer === undefined) o = o.parent;
      if (!o) return "caixa";
      return o.userData.boxKey || o.userData.toolId || "gaveta:" + o.userData.drawer;
    },
    dispose() {
      alive = false;
      foams.forEach((f) => f.dispose());
      [...entries.keys()].forEach(drop);
      chest?.dispose();
      cart.dispose();
    },
  };
}
