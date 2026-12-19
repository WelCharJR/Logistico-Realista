import * as THREE from "three";
import { BADGES } from "../../domain/tools/badges.js";
import { BOX_DRAWERS } from "../../domain/tools/toolbox.js";
import { isSetCase } from "../../domain/tools/rivetSets.js";
import { toolSize } from "../../domain/tools/toolTypes.js";
import { dressStampCase } from "../tools/stampCase.js";
import { loadStampModels } from "../tools/stampModels.js";
import { fitScale } from "../tools/toolFit.js";
import { toolSilhouette } from "../tools/toolSilhouette.js";
import { FLIGHT, flightPose } from "./boxFlight.js";
import { BOX_VIEW, frameBox } from "./boxFrame.js";
import { CHEST_TILT, buildToolChest } from "./buildToolChest.js";
import { chestModel, loadChestModel, modelFits } from "./chestModel.js";
import { FOAM_H, createDrawerFoam } from "./drawerFoam.js";

// A caixa de ferramentas na frente da câmera: cena e câmera próprias (desenhada por cima do hangar,
// toolboxControl.js), com gavetas. Uma só fica aberta (a tray); as outras mostram a frente, com a
// contagem. Cada ferramenta é um objeto só, solto na cena: ou está no lugar dela na gaveta, ou voando
// para lá, ou voltando para o gaveteiro (home). Um alvo novo no meio do voo parte de onde ela está. A
// "devolvendo" (going) já sai para o gaveteiro, mas só pousa quando deixa a lista (registro feito); se
// continuar com a pessoa, volta para a gaveta da caixa.
//   sync(state, { poseOf }): state = { view, barPx, barArea, items, spots, tray, latched, badges };
//   poseOf(ref) = pose da ferramenta no gaveteiro, já na câmera da caixa (boxFlight.screenPose). Com a
//   caixa fechada (ou na primeira vez, cena refeita) os itens entram e saem sem voo.
//   latched: todas as gavetas fechadas e as travas batidas; badges: conta das chapinhas (badgeUse).

const DRAWER = { seconds: 0.35, latch: 0.15 };
const RAISED = 0.02; // a marcada para devolver fica um pouco levantada
const WAIT = { lift: 0.06, land: 0.15 }; // a "devolvendo" espera o registro acima do lugar dela; registrada, desce (s)
const toward = (v, goal, step) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));
const smooth = (t) => t * t * (3 - 2 * t);

export function createToolboxView({ models, reducedMotion = false }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(BOX_VIEW.fov, 1, 0.1, 40);
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(-2, 5, 4);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc4cee0, 2), sun);
  let chest = null;
  let opens = []; // abertura de cada gaveta (0 a 1)
  let latchT = 0;
  const foams = new Map(); // gaveta -> espuma

  const entries = new Map(); // key -> { wrap, holder, spot, state, ref, home, flight }
  const outlines = new Map(); // "tipo|medidas" -> contorno
  const ray = new THREE.Raycaster();
  let state = null;
  let poseOf = () => null;
  let screen = { w: 1, h: 1 };
  let shift = 0; // px: a imagem vai para o meio da barra
  let shown = 0; // 0 abaixo da tela, 1 à vista
  let peek = 0; // na faixa: segundos que a caixa ainda fica à vista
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
        if (!still) peek = FLIGHT.seconds + FLIGHT.peek;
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
      chest.group.rotation.x = CHEST_TILT;
      chest.group.visible = false;
      scene.add(chest.group);
      opens = chest.drawers.map((_, i) => opens[i] || 0);
      for (const [i, foam] of foams) {
        if (chest.drawers[i]) chest.drawers[i].content.add(foam.group);
        else foam.dispose(), foams.delete(i);
      }
      if (old) scene.remove(old.group), old.dispose();
    }
    chest.setCounts(chest.drawers.map((_, i) => trays.filter((t) => t === i).length));
    const { own = 0, used = 0 } = state.badges || {};
    const mine = Math.min(own, used);
    chest.setBadges({ free: BADGES - used, drafts: used - mine, mine });
  }

  // Uma gaveta por vez: a nova só começa a sair com a outra já a meio caminho de volta.
  function moveDrawers(dt) {
    const target = state.latched ? -1 : state.tray;
    opens = opens.map((t, i) => {
      const goal = i === target && !opens.some((o, j) => j !== i && o > 0.5) ? 1 : i === target ? t : 0;
      return reducedMotion ? Number(i === target) : toward(t, goal, dt / DRAWER.seconds);
    });
    opens.forEach((t, i) => chest.setOpen(i, smooth(t)));
    const shut = state.latched && opens.every((t) => t === 0) ? 1 : 0;
    latchT = reducedMotion ? shut : toward(latchT, shut, dt / DRAWER.latch);
    chest.setLatch(smooth(latchT));
  }

  // espuma das gavetas à mostra
  function dressFoams() {
    opens.forEach((t, i) => {
      if (t > 0 && !foams.has(i)) foams.set(i, createDrawerFoam()), chest.drawers[i].content.add(foams.get(i).group);
      const foam = foams.get(i);
      if (!foam) return;
      foam.group.visible = t > 0;
      if (t > 0) foam.dress([...entries].filter(([, e]) => !e.home && e.spot.tray === i));
    });
  }

  const inSight = (o) => !o || (o.visible && inSight(o.parent));
  const slotPose = (e) => {
    const { content } = chest.drawers[e.spot.tray];
    const y = (e.floorY ?? FOAM_H) + (e.state === "marcada" ? RAISED : 0);
    return { position: content.localToWorld(new THREE.Vector3(e.spot.x, y, e.spot.z)), quaternion: content.getWorldQuaternion(new THREE.Quaternion()), scale: chest.group.scale.x };
  };

  const goal = () => (!state || state.view === "fechada" ? 0 : state.view === "aberta" || peek > 0 ? 1 : 0);
  const flying = () => [...entries.values()].some((e) => e.flight || e.going || e.home);

  function update(dt) {
    if (!state) return;
    peek = Math.max(0, peek - dt);
    shown = reducedMotion ? goal() : toward(shown, goal(), dt / FLIGHT.reveal);
    moveDrawers(dt);
    const f = frameBox({ ...screen, barPx: state.barPx, area: state.barArea, reveal: smooth(shown), size: chest.size });
    if (f.shiftPx !== shift) {
      shift = f.shiftPx;
      camera.setViewOffset(screen.w, screen.h, -shift, 0, screen.w, screen.h);
    }
    chest.group.visible = shown > 0;
    chest.group.position.set(f.x, f.y, f.z);
    chest.group.scale.setScalar(f.scale);
    chest.group.updateMatrixWorld(true);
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
      e.wrap.visible = Boolean(e.holder) && (Boolean(e.flight) || e.going || e.home || (shown > 0 && opens[e.spot.tray] > 0));
    }
  }

  return {
    scene,
    camera,
    needsEnvironment: () => !env && Boolean(chest?.model), // só o modelo do Blender tem metal de verdade
    setEnvironment: (texture) => ((env = texture), chest?.setEnvironment(texture)),
    sync,
    update,
    resize(w, h) {
      screen = { w, h };
      camera.aspect = w / h;
      camera.setViewOffset(w, h, -shift, 0, w, h);
    },
    active: () => shown > 0 || goal() > 0 || flying(),
    reveal: () => shown,
    // com a caixa à vista: { topPx, spot } (boxFrame.js)
    frame: () => (chest ? frameBox({ ...screen, barPx: state.barPx || 0, area: state.barArea, size: chest.size }) : { topPx: 0, spot: null }),
    // ferramentas voltando para a gaveta (o modelo de lá fica escondido até elas pousarem)
    homing: () => [...entries.values()].filter((e) => e.home).map((e) => e.ref),
    slotPoint: (key) => slotPose(entries.get(key)).position,
    // chave da ferramenta (ou do recorte) no ponto da tela, "gaveta:N" na frente de uma fechada,
    // "caixa" no resto dela, null fora
    pick(ndc) {
      if (shown < 0.5) return null;
      scene.updateMatrixWorld();
      ray.setFromCamera(ndc, camera);
      const targets = [chest.group, ...[...entries.values()].filter((e) => e.wrap.visible && !e.home && !e.going).map((e) => e.wrap)];
      const hit = ray.intersectObjects(targets, true).find((i) => inSight(i.object)); // o raio do Three acerta também o escondido
      if (!hit) return null;
      let o = hit.object;
      while (o && !o.userData.boxKey && !o.userData.hole && o.userData.drawer === undefined) o = o.parent;
      if (!o || o.userData.drawer === state.tray) return "caixa";
      return o.userData.boxKey || o.userData.toolId || "gaveta:" + o.userData.drawer;
    },
    dispose() {
      alive = false;
      foams.forEach((f) => f.dispose());
      [...entries.keys()].forEach(drop);
      chest?.dispose();
    },
  };
}
