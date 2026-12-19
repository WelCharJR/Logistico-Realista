import * as THREE from "three";
import { drawerFocus } from "./drawerView.js";
import { BOX } from "./buildPescador.js";
import { textTexture } from "../core/theme.js";
import { CONTENTS_LAYER, contentKind, contentsGeometry, contentsMaterial } from "./binModel.js";

// Caixa aberta do armário pescador (estado do app: { pescadorId, boxId } ou null): as portas abrem,
// e enquanto estiverem abertas TODAS as caixas mostram as caixinhas, o conteúdo e as tampinhas
// transparentes (dobradiça na espinha do meio). As caixas de cima da escolhida levantam, ela
// desliza para fora e só ela mostra os nomes. Destacar uma caixinha abre só a tampa dela.
// A câmera vai até a caixa e volta como a da gaveta do gaveteiro. Uma caixa aberta por vez; o que
// foi criado ao abrir é descartado ao fechar.
// Marca própria (stage.state.boxOpen) e a vista de antes dividida com a gaveta (stage.closeUpMem):
// passar de uma gaveta aberta para uma caixa (ou o contrário) não devolve a câmera no meio.
export const BOX_OPEN = { slide: 0.42, lift: 0.05, doorDeg: 105, lidDeg: 110, seconds: 0.26 };

const ease = (t) => 1 - Math.pow(1 - t, 3);
const CELL = { free: "#55645e", full: "#e8ecef", mark: "#f2b51d", lid: "#d6ecff" };
const rad = THREE.MathUtils.degToRad;

// Caixinhas (malha com toolId = alvo do clique) e tampinhas (pivô na espinha; não pegam clique,
// que passa para a caixinha embaixo). Devolve { added, lids: Map(cellId -> pivô), lidMat }.
function addCells(box, data, labeled) {
  const added = [];
  const lids = new Map();
  const h = box.userData.height;
  const cw = (BOX.w - 0.03) / data.perSide;
  const cd = (BOX.d - BOX.spine) / 2 - 0.012;
  const lidMat = new THREE.MeshStandardMaterial({ color: CELL.lid, roughness: 0.15, transparent: true, opacity: 0.38 });
  data.cells.forEach((cell) => {
    const side = cell.id[0] === "A" ? 1 : -1; // A na frente (+z), B atrás
    const col = Number(cell.id.slice(1)) - 1;
    const x = -BOX.w / 2 + 0.015 + cw * (col + 0.5);
    const z = box.userData.rows[cell.id[0]];
    const filled = Boolean(cell.name || cell.code);
    const m = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.01, 0.006, cd - 0.006), new THREE.MeshStandardMaterial({ color: filled ? CELL.full : CELL.free, roughness: 0.7 }));
    m.position.set(x, -h / 2 + BOX.base + 0.004, z);
    m.userData.toolId = cell.id;
    box.add(m);
    added.push(m);
    const pivot = new THREE.Group();
    pivot.position.set(x, -h / 2 + BOX.rim + 0.003, (side * BOX.spine) / 2); // o vidro (6 mm) apoiado no topo das paredes
    const plate = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.006, 0.006, cd), lidMat);
    plate.position.z = (side * cd) / 2;
    plate.raycast = () => {};
    pivot.add(plate);
    pivot.userData = { lidOf: cell.id, side };
    box.add(pivot);
    added.push(pivot, plate);
    lids.set(cell.id, pivot);
    if (!filled) return;
    added.push(addPile(box, cell, x, z, cw, cd));
    if (!labeled) return; // nomes só na caixa aberta (os das outras apareceriam através da pilha)
    const text = (cell.name || cell.code).slice(0, 14);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(text, { width: 256, height: 64, font: "700 30px Inter, system-ui, sans-serif" }), depthTest: false }));
    const lw = Math.min(0.15, cw * 1.05);
    sprite.scale.set(lw, lw / 4, 1); // proporção da imagem do texto (256 × 64)
    sprite.position.set(x, h / 2 + 0.024, z); // em cima da caixinha (fica no lugar com a tampa aberta)
    sprite.renderOrder = 10;
    sprite.raycast = () => {}; // o nome não pega clique (vai para a caixinha embaixo)
    box.add(sprite);
    added.push(sprite);
  });
  return { added, lids, lidMat };
}

// Monte de peças da caixinha preenchida: o mesmo dos kanbans (tipo pelo código), encolhido para
// caber nela. Geometria e material são compartilhados (não descartar); não pega clique.
const PILE_H = 0.034;
function addPile(box, cell, x, z, cw, cd) {
  const geo = contentsGeometry(contentKind(cell.code || cell.name));
  if (!geo.boundingBox) geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const pile = new THREE.Mesh(geo, contentsMaterial());
  pile.scale.set((cw - 0.014) / (max.x - min.x), PILE_H / (max.y - min.y), (cd - 0.014) / (max.z - min.z));
  const floor = -box.userData.height / 2 + BOX.base;
  pile.position.set(x - ((min.x + max.x) / 2) * pile.scale.x, floor - min.y * pile.scale.y, z - ((min.z + max.z) / 2) * pile.scale.z);
  pile.layers.set(CONTENTS_LAYER);
  pile.raycast = () => {};
  pile.userData.pileOf = cell.id;
  box.add(pile);
  return pile;
}

export function createPescadorControl(stage, { focusRef, rig, layoutRef, restoreDelay = 250 }) {
  let key = null;
  let current = null; // { box, added, mark }
  const mem = (stage.closeUpMem ??= { before: null }); // vista antes da 1ª gaveta/caixa (dividida)
  let restore = null;
  let lastId = null; // armário da última caixa aberta
  const motions = new Map(); // objeto -> { apply(k), from, to, t, now }
  const flag = (v) => stage.state && (stage.state.boxOpen = v);
  const setCloseUp = () => stage.state && (stage.state.closeUp = Boolean(mem.before));
  const otherOpen = () => Boolean(stage.state?.drawerOpen || stage.state?.brocarioOpen);
  const isCabinet = (id) => (layoutRef.current.cabinets || []).some((c) => c.id === id);
  const slide = (box) => (k) => (box.position.z = box.userData.closedZ + BOX_OPEN.slide * k);
  const swing = (group) => (k) => group.userData.doors.forEach((d) => (d.rotation.y = d.userData.side * rad(BOX_OPEN.doorDeg) * k));
  const hinge = (pivot) => (k) => (pivot.rotation.x = -pivot.userData.side * rad(BOX_OPEN.lidDeg) * k);
  const raise = (box) => (k) => (box.position.y = box.userData.baseY + BOX_OPEN.lift * k);
  // anima obj de onde está até to (0 fechado, 1 aberto), começando depois de delay segundos; com
  // movimento reduzido (ou instant), vai direto
  const animate = (obj, apply, to, delay = 0, instant = false) => {
    const from = motions.get(obj)?.now ?? obj.userData.openK ?? 0;
    obj.userData.openK = to;
    if (instant || stage.reducedMotion || from === to) return apply(to), motions.delete(obj);
    motions.set(obj, { apply, from, to, t: -delay / BOX_OPEN.seconds, now: from });
  };
  // Pilha: com a caixa `open` aberta, as de cima dela (mesma pilha) ficam levantadas; o resto, no lugar.
  // Devolve se alguma vai subir (a caixa só sai depois).
  const stack = (group, open, delay = 0, instant = false) => {
    let lifts = false;
    for (const b of group?.userData.boxes || []) {
      const up = Boolean(open) && Math.abs(b.position.x - open.position.x) < 1e-6 && b.userData.baseY > open.userData.baseY;
      if (up && !b.userData.liftKey.userData.openK) lifts = true;
      animate(b.userData.liftKey, raise(b), up ? 1 : 0, delay, instant);
    }
    return lifts;
  };
  const pose = (box, k, delay = 0) => animate(box, slide(box), k, delay);
  // Armário arrumado (portas abertas): caixinhas, conteúdo e tampinhas de todas as caixas.
  // entries: boxId -> { box, added, lids, lidMat, dataKey }; só refaz a caixa que mudou.
  let dressed = null; // { pescadorId, entries: Map }
  const undress = (e) => {
    for (const l of e.lids.values()) motions.delete(l);
    e.lidMat.dispose();
    for (const o of e.added) {
      if (o.isObject3D) o.parent?.remove(o);
      if (!o.isSprite && !o.geometry?.userData.shared) o.geometry?.dispose(); // o monte de peças é compartilhado
      if (o.material?.userData.shared) continue;
      o.material?.map?.dispose();
      o.material?.dispose();
    }
  };
  const undressAll = () => {
    for (const e of dressed?.entries.values() || []) undress(e);
    dressed = null;
  };
  // devolve quantas caixas foram refeitas
  const dress = (p, group, openBoxId) => {
    if (dressed?.pescadorId !== p.id) undressAll();
    dressed ??= { pescadorId: p.id, entries: new Map() };
    let rebuilt = 0;
    for (const data of p.boxes) {
      const box = group.userData.boxes.find((b) => b.userData.drawerId === data.id);
      const dataKey = JSON.stringify(data) + (data.id === openBoxId ? "#nomes" : "");
      const e = dressed.entries.get(data.id);
      if (e && e.box === box && e.dataKey === dataKey) continue;
      if (e) undress(e);
      dressed.entries.set(data.id, { box, ...addCells(box, data, data.id === openBoxId), dataKey });
      rebuilt++;
    }
    for (const [id, e] of dressed.entries) if (!p.boxes.some((b) => b.id === id)) undress(e), dressed.entries.delete(id);
    return rebuilt;
  };
  const clear = () => {
    if (!current) return;
    pose(current.box, 0);
    current = null;
  };
  const doors = (pescadorId, to) => {
    const group = stage.pescadorMeshes?.get(pescadorId);
    if (group) animate(group, swing(group), to);
  };
  const find = (id) => (layoutRef.current.pescadores || []).find((p) => p.id === id);

  const resolve = (open) => {
    const p = find(open.pescadorId);
    const group = stage.pescadorMeshes?.get(open.pescadorId);
    const data = p?.boxes.find((b) => b.id === open.boxId);
    const box = group?.userData.boxes.find((b) => b.userData.drawerId === open.boxId);
    return data && box ? { p, group, data, box } : null;
  };

  // refresh: a mesma caixa continua aberta, mas o conteúdo (ou o armário inteiro) mudou
  function sync(open, { stay = null, refresh = false } = {}) {
    const next = open ? open.pescadorId + "/" + open.boxId : null;
    if (!next) {
      const wasOpen = Boolean(key);
      if (key) {
        clear();
        undressAll();
        stack(stage.pescadorMeshes?.get(key.split("/")[0]), null, BOX_OPEN.seconds); // a caixa volta, depois a pilha desce
        doors(key.split("/")[0], 0);
        key = null;
        flag(false);
      }
      if (!mem.before) return;
      const p = stay && find(stay);
      if (p) {
        // o armário continua selecionado: de frente para ele (a vista de antes fica guardada)
        const moved = stay !== lastId;
        lastId = stay;
        if (wasOpen || moved) {
          const v = drawerFocus(p, { x: p.x, y: 0.5, z: p.z }, 0);
          focusRef.current(v.x, v.z, 3, v.angle, v.y);
        }
        return;
      }
      if (stay && isCabinet(stay)) return; // foi para um gaveteiro: quem cuida da câmera é a gaveta
      clearTimeout(restore);
      restore = setTimeout(() => {
        restore = null;
        if (key || !mem.before || otherOpen()) return; // a gaveta aberta agora é dona da vista
        focusRef.current(mem.before.x, mem.before.z, mem.before.radius, mem.before.angle, mem.before.y);
        mem.before = null;
        setCloseUp();
      }, restoreDelay);
      return;
    }
    if (next === key && refresh) {
      const r = resolve(open);
      if (!r) return sync(null, { stay });
      // nada mudou nas caixas (digitando o nome do armário): nada a refazer
      const mark = current?.mark ?? null;
      if (!dress(r.p, r.group, open.boxId) && r.box === current?.box) return;
      current = { box: r.box, boxId: open.boxId, mark: null };
      // tudo já aberto: põe no lugar na hora (animar de novo fazia a tampa e as portas baterem)
      r.box.userData.openK = 1;
      motions.delete(r.box);
      slide(r.box)(1);
      stack(r.group, r.box, 0, true);
      r.group.userData.openK = 1;
      motions.delete(r.group);
      swing(r.group)(1);
      const lid = mark && dressed.entries.get(open.boxId)?.lids.get(mark);
      if (lid) (lid.userData.openK = 1), hinge(lid)(1);
      return highlight(mark);
    }
    if (next === key) return;
    const r = resolve(open);
    if (!r) return;
    const prev = key && key.split("/")[0];
    if (prev && prev !== open.pescadorId) {
      doors(prev, 0); // outro armário: o anterior fecha as portas e baixa a pilha
      stack(stage.pescadorMeshes?.get(prev), null, BOX_OPEN.seconds);
    }
    const switching = Boolean(current) && prev === open.pescadorId;
    clear();
    const { p, group, data, box } = r;
    clearTimeout(restore);
    restore = null;
    if (!mem.before) mem.before = rig.view();
    setCloseUp();
    flag(true);
    key = next;
    lastId = open.pescadorId;
    dress(p, group, data.id);
    current = { box, boxId: data.id, mark: null };
    // a anterior volta primeiro; a pilha desta levanta; só então a caixa sai
    const lifts = stack(group, box, switching ? BOX_OPEN.seconds : 0);
    pose(box, 1, (switching ? BOX_OPEN.seconds : 0) + (lifts ? BOX_OPEN.seconds : 0));
    doors(open.pescadorId, 1); // trocar de caixa no mesmo armário: as portas já estão abertas
    const point = group.localToWorld(new THREE.Vector3(box.position.x, box.position.y, box.userData.closedZ + BOX_OPEN.slide));
    const v = drawerFocus(p, point, stage.host.clientWidth > 900 ? 0.45 : 0);
    focusRef.current(v.x, v.z, v.radius, v.angle, v.y);
  }

  // Destaca a caixinha (busca, toque): abre a tampa dela (fecha a da anterior) e pinta o fundo;
  // devolve se achou.
  function highlight(cellId) {
    const e = current && dressed?.entries.get(current.boxId);
    if (!e) return false;
    const found = e.lids.has(cellId);
    for (const [id, pivot] of e.lids) animate(pivot, hinge(pivot), found && id === cellId ? 1 : 0);
    for (const o of e.added) if (o.isMesh && o.userData.toolId) o.material.emissive?.set(o.userData.toolId === cellId ? CELL.mark : "#000000");
    current.mark = found ? cellId : null;
    return found;
  }

  return {
    sync,
    highlight,
    update(dt) {
      for (const [obj, m] of motions) {
        m.t = Math.min(1, m.t + dt / BOX_OPEN.seconds);
        if (m.t <= 0) continue; // ainda esperando a vez (ex.: a caixa espera a pilha levantar)
        m.now = m.from + (m.to - m.from) * ease(m.t);
        m.apply(m.now);
        if (m.t >= 1) motions.delete(obj);
      }
    },
    dispose() {
      clearTimeout(restore);
      clear();
      undressAll();
      if (key) flag(false);
    },
  };
}
