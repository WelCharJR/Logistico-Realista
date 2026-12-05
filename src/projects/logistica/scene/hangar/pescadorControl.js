import * as THREE from "three";
import { drawerFocus } from "./drawerView.js";
import { BOX } from "./buildPescador.js";
import { textTexture } from "../core/theme.js";

// Caixa aberta do armário pescador (estado do app: { pescadorId, boxId } ou null): a caixa sai da
// prateleira, a tampa abre e as caixinhas aparecem com o nome (ou o código) em cima. A câmera vai
// até ela e volta como a da gaveta do gaveteiro (fechar com o armário selecionado fica de frente
// para ele). Uma caixa aberta por vez; o que foi criado ao abrir é descartado ao fechar.
// Marca própria (stage.state.boxOpen) e a vista de antes dividida com a gaveta (stage.closeUpMem):
// passar de uma gaveta aberta para uma caixa (ou o contrário) não devolve a câmera no meio.
export const BOX_OPEN = { slide: 0.35, lidDeg: 100, seconds: 0.22 };

const ease = (t) => 1 - Math.pow(1 - t, 3);
const CELL = { free: "#dfe6f2", full: "#ffffff", mark: "#f2b51d" };

function addCells(box, data) {
  const added = [];
  const cw = (BOX.w - 0.02) / data.perSide;
  const cd = (BOX.d - 0.02) / 2;
  data.cells.forEach((cell) => {
    const side = cell.id[0] === "A" ? 1 : -1; // A na frente, B atrás
    const col = Number(cell.id.slice(1)) - 1;
    const x = -BOX.w / 2 + 0.01 + cw * (col + 0.5);
    const filled = Boolean(cell.name || cell.code);
    const m = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.008, box.userData.height * 0.55, cd - 0.008), new THREE.MeshStandardMaterial({ color: filled ? CELL.full : CELL.free, roughness: 0.6 }));
    m.position.set(x, -box.userData.height * 0.15, (side * cd) / 2);
    m.userData.toolId = cell.id;
    box.add(m);
    added.push(m);
    if (!filled) return;
    const text = (cell.name || cell.code).slice(0, 18);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(text, { width: 256, height: 64, font: "700 30px Inter, system-ui, sans-serif" }), depthTest: false }));
    sprite.scale.set(Math.min(0.16, cw * 1.6), 0.04, 1);
    sprite.position.set(x, box.userData.height * 0.45, (side * cd) / 2);
    sprite.renderOrder = 10;
    sprite.raycast = () => {}; // o nome não pega clique (vai para a caixinha embaixo)
    box.add(sprite);
    added.push(sprite);
  });
  return added;
}

export function createPescadorControl(stage, { focusRef, rig, layoutRef, restoreDelay = 250 }) {
  let key = null;
  let current = null; // { box, added, mark }
  const mem = (stage.closeUpMem ??= { before: null }); // vista antes da 1ª gaveta/caixa (dividida)
  let restore = null;
  let lastId = null; // armário da última caixa aberta
  const motions = new Map(); // caixa -> { from, to, t }
  const flag = (v) => stage.state && (stage.state.boxOpen = v);
  const setCloseUp = () => stage.state && (stage.state.closeUp = Boolean(mem.before));
  const otherOpen = () => Boolean(stage.state?.drawerOpen);
  const isCabinet = (id) => (layoutRef.current.cabinets || []).some((c) => c.id === id);
  const pose = (box, k) => {
    box.position.z = box.userData.closedZ + BOX_OPEN.slide * k;
    box.userData.lid.rotation.x = -THREE.MathUtils.degToRad(BOX_OPEN.lidDeg) * k;
  };
  const animate = (box, to) => {
    const from = motions.get(box)?.now ?? (to ? 0 : 1);
    if (stage.reducedMotion) return pose(box, to), motions.delete(box);
    motions.set(box, { from, to, t: 0, now: from });
  };
  const drop = () => {
    for (const o of current?.added || []) {
      current.box.remove(o);
      o.geometry?.dispose();
      o.material.map?.dispose();
      o.material.dispose();
    }
  };
  const clear = () => {
    if (!current) return;
    drop();
    animate(current.box, 0);
    current = null;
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
        focusRef.current(mem.before.x, mem.before.z, mem.before.radius, mem.before.angle);
        mem.before = null;
        setCloseUp();
      }, restoreDelay);
      return;
    }
    if (next === key && refresh) {
      const r = resolve(open);
      if (!r) return sync(null, { stay });
      // a caixa aberta não mudou (digitando o nome do armário, edição noutra caixa): nada a refazer
      if (r.box === current?.box && JSON.stringify(r.data) === current.dataKey) return;
      drop();
      current = { box: r.box, added: addCells(r.box, r.data), dataKey: JSON.stringify(r.data) };
      motions.delete(r.box);
      return pose(r.box, 1);
    }
    if (next === key) return;
    const r = resolve(open);
    if (!r) return;
    clear();
    const { p, group, data, box } = r;
    clearTimeout(restore);
    restore = null;
    if (!mem.before) mem.before = rig.view();
    setCloseUp();
    flag(true);
    key = next;
    lastId = open.pescadorId;
    current = { box, added: addCells(box, data), dataKey: JSON.stringify(data) };
    animate(box, 1);
    const point = group.localToWorld(new THREE.Vector3(0, box.position.y, box.userData.closedZ + BOX_OPEN.slide));
    const v = drawerFocus(p, point, stage.host.clientWidth > 900 ? 0.45 : 0);
    focusRef.current(v.x, v.z, v.radius, v.angle, v.y);
  }

  // Destaca a caixinha (busca, toque): pinta a de cima de amarelo; devolve se achou.
  function highlight(cellId) {
    if (!current) return false;
    for (const o of current.added) if (o.isMesh) o.material.emissive?.set(o.userData.toolId === cellId ? CELL.mark : "#000000");
    return current.added.some((o) => o.userData.toolId === cellId);
  }

  return {
    sync,
    highlight,
    update(dt) {
      for (const [box, m] of motions) {
        m.t = Math.min(1, m.t + dt / BOX_OPEN.seconds);
        m.now = m.from + (m.to - m.from) * ease(m.t);
        pose(box, m.now);
        if (m.t >= 1) motions.delete(box);
      }
    },
    dispose() {
      clearTimeout(restore);
      clear();
      if (key) flag(false);
    },
  };
}
