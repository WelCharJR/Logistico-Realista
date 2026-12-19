import * as THREE from "three";
import { BOX } from "../../domain/tools/toolbox.js";
import { isSetCase } from "../../domain/tools/rivetSets.js";
import { toolSize } from "../../domain/tools/toolTypes.js";
import { COLORS } from "../core/theme.js";
import { buildFoam } from "../hangar/foam.js";
import { dressStampCase } from "../tools/stampCase.js";
import { loadStampModels } from "../tools/stampModels.js";
import { fitScale } from "../tools/toolFit.js";
import { toolSilhouette } from "../tools/toolSilhouette.js";
import { FLIGHT, flightPose } from "./boxFlight.js";
import { BOX_VIEW, frameBox } from "./boxFrame.js";
import { buildToolbox } from "./buildToolbox.js";

// A caixa de ferramentas na frente da câmera: cena e câmera próprias (desenhada por cima do hangar,
// toolboxControl.js), com a espuma recortada e as ferramentas. Cada ferramenta é um objeto só, solto
// na cena: ou está no lugar dela na bandeja, ou voando para lá, ou voltando para a gaveta (home). Um
// alvo novo no meio do voo parte de onde ela está. A "devolvendo" (going) já sai para a gaveta, mas
// só pousa quando deixa a lista (registro feito); se continuar com a pessoa, volta para a bandeja.
//   sync(state, { poseOf }): state = { view, barPx, barArea, items, spots, tray, lid }; poseOf(ref) = pose da
//   ferramenta na gaveta, já na câmera da caixa (boxFlight.screenPose). Com a caixa fechada (ou na
//   primeira vez, cena refeita) os itens entram e saem sem voo.

const CUT = 0.7; // quanto da ferramenta entra na espuma
const FOAM_H = BOX.h * 0.85;
const RAISED = 0.02; // a marcada para devolver fica um pouco levantada
const RING = { separada: COLORS.yellow, marcada: COLORS.green };
const FLOOR = { marcada: COLORS.green };
const WAIT = { lift: 0.06, land: 0.15 }; // a "devolvendo" espera o registro acima do lugar dela; registrada, desce (s)
const toward = (v, goal, step) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));
const smooth = (t) => t * t * (3 - 2 * t);

export function createToolboxView({ models, reducedMotion = false }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(BOX_VIEW.fov, 1, 0.1, 40);
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(-2, 5, 4);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc4cee0, 2), sun);
  const box = buildToolbox();
  box.group.rotation.x = BOX_VIEW.tilt;
  box.group.visible = false;
  scene.add(box.group);
  const closed = new THREE.Box3();
  box.setLid(0);
  box.group.rotation.x = 0;
  closed.setFromObject(box.group);
  box.group.rotation.x = BOX_VIEW.tilt;
  const size = closed.getSize(new THREE.Vector3());
  const outer = { w: size.x, h: size.y, d: size.z };

  const entries = new Map(); // key -> { wrap, holder, spot, state, ref, home, flight }
  const outlines = new Map(); // "tipo|medidas" -> contorno
  const ray = new THREE.Raycaster();
  let state = null;
  let poseOf = () => null;
  let screen = { w: 1, h: 1 };
  let shift = 0; // px: a imagem vai para o meio da barra
  let shown = 0; // 0 abaixo da tela, 1 à vista
  let lidT = 0;
  let peek = 0; // na faixa: segundos que a caixa ainda fica à vista
  let foam = null;
  let foamKey = null;
  let rings = [];
  let alive = true;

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
      foamKey = null; // agora o recorte tem o formato dela
    }, () => {});
    return e;
  }
  const sigOf = (t) => [t.type, t.size, JSON.stringify(t.stamps ?? null)].join("|");

  function sync(next, opts) {
    const still = reducedMotion || !state || state.view === "fechada";
    state = next;
    poseOf = opts.poseOf;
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

  const clearFoam = () => {
    foam?.dispose();
    if (foam) box.content.remove(foam.group);
    rings.forEach((r) => (box.content.remove(r), r.geometry.dispose(), r.material.dispose()));
    rings = [];
    foam = null;
  };
  // espuma da bandeja atual: refeita só quando muda um recorte (lugar, formato ou cor)
  function dressFoam() {
    const here = [...entries].filter(([, e]) => !e.home && e.spot.tray === state.tray);
    const key = state.tray + ":" + here.map(([k, e]) => [k, e.spot.x, e.spot.z, e.state, !!e.holder].join()).join(";");
    if (key === foamKey) return;
    foamKey = key;
    clearFoam();
    const spots = here.map(([k, e]) => ({ ...e.spot, toolId: k }));
    foam = buildFoam({ w: BOX.w, d: BOX.d, thickness: FOAM_H, spots, cutDepth: (s) => s.h * CUT, outlines: new Map(here.map(([k, e]) => [k, e.outline])), floorColor: (s) => FLOOR[entries.get(s.toolId).state] || null });
    box.content.add(foam.group);
    for (const [k, e] of here) {
      e.floorY = foam.floors.find((f) => f.userData.toolId === k).userData.floorY;
      if (!RING[e.state]) continue;
      const { x, z, w, d } = e.spot;
      const pts = (e.outline || [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]).map(([px, pz]) => new THREE.Vector3(x + px, FOAM_H + 0.002, z + pz));
      const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: RING[e.state] }));
      ring.raycast = () => {};
      rings.push(ring);
      box.content.add(ring);
    }
  }

  const slotPose = (e) => {
    const y = (e.floorY ?? FOAM_H) + (e.state === "marcada" ? RAISED : 0);
    return { position: box.content.localToWorld(new THREE.Vector3(e.spot.x, y, e.spot.z)), quaternion: box.content.getWorldQuaternion(new THREE.Quaternion()), scale: box.group.scale.x };
  };

  const goal = () => (!state || state.view === "fechada" ? 0 : state.view === "aberta" || peek > 0 ? 1 : 0);
  const flying = () => [...entries.values()].some((e) => e.flight || e.going || e.home);

  function update(dt) {
    if (!state) return;
    peek = Math.max(0, peek - dt);
    shown = reducedMotion ? goal() : toward(shown, goal(), dt / FLIGHT.reveal);
    lidT = reducedMotion ? (state.lid === "aberta" ? 1 : 0) : toward(lidT, state.lid === "aberta" ? 1 : 0, dt / FLIGHT.lid);
    box.setLid(smooth(lidT));
    const f = frameBox({ ...screen, barPx: state.barPx, area: state.barArea, reveal: smooth(shown), size: outer });
    if (f.shiftPx !== shift) {
      shift = f.shiftPx;
      camera.setViewOffset(screen.w, screen.h, -shift, 0, screen.w, screen.h);
    }
    box.group.visible = shown > 0;
    box.group.position.set(f.x, f.y, f.z);
    box.group.scale.setScalar(f.scale);
    box.group.updateMatrixWorld(true);
    dressFoam();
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
      e.wrap.visible = Boolean(e.holder) && (Boolean(e.flight) || e.going || e.home || (shown > 0 && e.spot.tray === state.tray));
    }
  }

  return {
    scene,
    camera,
    sync,
    update,
    resize(w, h) {
      screen = { w, h };
      camera.aspect = w / h;
      camera.setViewOffset(w, h, -shift, 0, w, h);
    },
    active: () => shown > 0 || goal() > 0 || flying(),
    reveal: () => shown,
    topPx: () => frameBox({ ...screen, barPx: state?.barPx || 0, area: state?.barArea, size: outer }).topPx,
    // ferramentas voltando para a gaveta (o modelo de lá fica escondido até elas pousarem)
    homing: () => [...entries.values()].filter((e) => e.home).map((e) => e.ref),
    slotPoint: (key) => slotPose(entries.get(key)).position,
    // chave da ferramenta (ou do recorte) no ponto da tela, "caixa" no resto dela, null fora
    pick(ndc) {
      if (shown < 0.5) return null;
      scene.updateMatrixWorld();
      ray.setFromCamera(ndc, camera);
      const targets = [box.group, ...[...entries.values()].filter((e) => e.wrap.visible && !e.home && !e.going).map((e) => e.wrap)];
      const hit = ray.intersectObjects(targets, true)[0];
      if (!hit) return null;
      let o = hit.object;
      while (o && !o.userData.boxKey && !o.userData.hole) o = o.parent;
      return o ? o.userData.boxKey || o.userData.toolId : "caixa";
    },
    dispose() {
      alive = false;
      clearFoam();
      [...entries.keys()].forEach(drop);
      box.dispose();
    },
  };
}
