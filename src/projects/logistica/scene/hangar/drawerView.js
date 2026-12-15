import * as THREE from "three";
import { CABINET } from "../../domain/tools/cabinet.js";
import { packDrawer } from "../../domain/tools/drawerLayout.js";
import { isSetCase } from "../../domain/tools/rivetSets.js";
import { isKnownType } from "../../domain/tools/toolTypes.js";
import { COLORS, textTexture } from "../core/theme.js";
import { buildFoam } from "./foam.js";
import { fitScale } from "../tools/toolFit.js";
import { toolSilhouette } from "../tools/toolSilhouette.js";
import { dressStampCase, markStampSlot, stepLid } from "../tools/stampCase.js";
import { loadStampModels } from "../tools/stampModels.js";

// Gaveta aberta (vista B): a gaveta desliza para fora, ganha bandeja, espuma recortada e os modelos
// das ferramentas (pedidos só agora, a models.get); a que está fora deixa o recorte vazio com o selo
// "Falta". Ao fechar, tudo o que foi criado é descartado (os modelos são clones que compartilham a
// geometria dos modelos-base: só saem da cena). Uma gaveta aberta por vez.

export const DRAWER = { slide: 0.56, seconds: 0.6, interiorZ: -0.27, cut: 0.7, lift: 0.025 }; // lift: subida da ferramenta sob o mouse

// Vista da câmera para a gaveta: de frente para o gaveteiro, perto, mirando um pouco à direita
// da gaveta para ela ficar no lado esquerdo da tela (o cartão fica à direita).
// shift = 0 centraliza (tela estreita: o cartão fica embaixo, não ao lado).
export function drawerFocus(cabinet, point, shift = 0.45) {
  const angle = THREE.MathUtils.degToRad(cabinet.rotation || 0);
  const right = { x: Math.cos(angle), z: -Math.sin(angle) };
  return { x: point.x + right.x * shift, z: point.z + right.z * shift, y: point.y, angle, radius: 2.0 };
}

const ease = (t) => 1 - Math.pow(1 - t, 3);

function label(text, bg) {
  const material = new THREE.SpriteMaterial({ map: textTexture(text, { width: 256, height: 64, bg, font: "700 34px Inter, system-ui, sans-serif" }), depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.16, 0.04, 1);
  sprite.renderOrder = 10;
  sprite.userData.drawerContent = true;
  sprite.raycast = () => {}; // selo não pega clique (o clique vai para o recorte embaixo)
  sprite.userData.text = text;
  return sprite;
}

export function createDrawerView(stage, { models, reducedMotion = false }) {
  let current = null; // { key, drawer, content, foam, spots, cabinet, gen }
  let motion = null; // { drawer, from, to, t, done }
  let gen = 0;
  let openKey = null; // "G-01/3" da gaveta aberta (null já ao começar a fechar)
  let marks = []; // destaque e selos (refeitos ao destacar)
  let highlighted = null;
  let hoverTag = null; // código da ferramenta sob o mouse
  let liftId = null; // ferramenta sob o mouse (sobe um pouco, mesmo a destacada)
  const clearHover = () => {
    if (!hoverTag) return;
    hoverTag.parent?.remove(hoverTag);
    hoverTag.material.map?.dispose();
    hoverTag.material.dispose();
    hoverTag = null;
  };
  const setFlag = (v) => stage.state && (stage.state.drawerOpen = v);
  const outlineCache = new Map(); // "tipo|tamanho|w|h|d" -> contorno (mesmo formato em toda gaveta)
  const outlineFor = (t, s, model) => {
    const k = [t.type, t.size, s.w, s.h, s.d].join("|");
    if (!outlineCache.has(k)) outlineCache.set(k, toolSilhouette(model, fitScale(model.userData.natural, s)));
    return outlineCache.get(k);
  };

  const clearMarks = () => {
    marks.forEach((m) => {
      m.parent?.remove(m);
      m.geometry?.dispose();
      m.material.map?.dispose();
      m.material.dispose();
    });
    marks = [];
  };
  const floorOf = (toolId) => current?.foam?.floors.find((f) => f.userData.toolId === toolId);
  const addMark = (obj) => (current.content.add(obj), marks.push(obj), obj);
  const paintMarks = (highlightId) => {
    highlighted = highlightId;
    clearMarks();
    if (!current?.foam) return; // espuma ainda montando: os selos entram quando ela chegar
    const { foam, drawerData } = current;
    for (const t of drawerData.tools) {
      const f = floorOf(t.id);
      if (!f) continue;
      const top = foam.group.position.y + current.thickness + 0.05;
      if (t.out) addMark(label("Falta", "#e5484d")).position.set(f.position.x, top, foam.group.position.z + f.position.z);
      // tipo que esta versão não conhece: caixa genérica com o código em cima
      else if (!isKnownType(t.type) && t.id !== highlightId) addMark(label(t.code || t.id, "#5d6778")).position.set(f.position.x, top, foam.group.position.z + f.position.z);
      if (t.id === highlightId) {
        const s = current.spots.find((p) => p.toolId === t.id);
        const y = foam.group.position.y + current.thickness + 0.003;
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3(s.x + (a * (s.w + 0.02)) / 2, y, foam.group.position.z + s.z + (b * (s.d + 0.02)) / 2));
        const ring = addMark(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: COLORS.blue })));
        ring.raycast = () => {};
        if (!t.out) {
          const tag = addMark(label(t.code || t.id, COLORS.blue));
          tag.position.set(s.x, top, foam.group.position.z + s.z);
          tag.userData.codeTag = true; // some com uma posição da caixa de estampos escolhida (taparia a marca)
        }
      }
    }
  };

  function disposeCurrent() {
    if (!current) return;
    clearHover();
    liftId = null;
    clearMarks();
    current.foam?.dispose();
    current.tray.forEach((m) => m.geometry.dispose());
    current.trayMaterial.dispose();
    current.drawer.remove(current.content);
    current = null;
    openKey = null;
  }
  // termina na hora a animação em andamento (abrir outra gaveta, fechar com outra fechando)
  function finish() {
    if (!motion) return;
    motion.drawer.position.z = motion.to;
    const done = motion.done;
    motion = null;
    done?.();
  }
  function animate(drawer, to, done) {
    if (reducedMotion) {
      drawer.position.z = to;
      return done?.();
    }
    motion = { drawer, from: drawer.position.z, to, t: 0, done };
  }

  // instant: reabre a mesma gaveta com os dados novos (edição), sem animar
  function open(cabinetGroup, cabinet, drawerId, { instant = false } = {}) {
    finish();
    if (current) closeNow();
    const drawer = cabinetGroup.userData.drawers.find((d) => d.userData.drawerId === drawerId);
    const drawerData = cabinet.drawers.find((d) => d.id === drawerId);
    if (!drawer || !drawerData) return;
    const dh = CABINET.drawerHeight[drawerData.depth];
    const thickness = dh * 0.75;
    const { spots } = packDrawer(drawerData);
    const content = new THREE.Group();
    content.userData.drawerContent = true;
    const bottomY = -drawer.userData.frontHeight / 2 + 0.012;
    // bandeja: fundo e três paredes (a frente é a própria gaveta)
    const trayMaterial = new THREE.MeshStandardMaterial({ color: "#5a6069", roughness: 0.5, metalness: 0.5 });
    const { w, d } = CABINET.inner;
    const wall = dh + 0.012;
    const tray = [
      [w + 0.02, 0.01, d + 0.02, 0, bottomY - 0.005, DRAWER.interiorZ],
      [0.01, wall, d + 0.02, -w / 2 - 0.005, bottomY + wall / 2, DRAWER.interiorZ],
      [0.01, wall, d + 0.02, w / 2 + 0.005, bottomY + wall / 2, DRAWER.interiorZ],
      [w + 0.02, wall, 0.01, 0, bottomY + wall / 2, DRAWER.interiorZ - d / 2 - 0.005],
    ].map(([sx, sy, sz, x, y, z]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), trayMaterial);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      content.add(m);
      return m;
    });
    drawer.add(content);
    const myGen = ++gen;
    current = { key: cabinet.id + "/" + drawerId, drawer, content, foam: null, spots, cabinet, drawerData, thickness, tray, trayMaterial, gen: myGen };
    openKey = current.key;
    setFlag(true);
    highlighted = null;
    // modelos de todas as ferramentas da gaveta, sob demanda: o contorno de cada uma recorta a
    // espuma (também das que estão fora: o recorte vazio mostra qual falta); as presentes entram nele
    const items = spots.map((s) => ({ s, t: drawerData.tools.find((x) => x.id === s.toolId) })).filter((x) => x.t);
    // caixa de estampos: espera também os estampos do Blender (se faltarem, ficam os de código)
    const stamps = items.some(({ t }) => isSetCase(t.type)) ? loadStampModels() : null;
    Promise.all([...items.map(({ t }) => models.get(t.type).catch(() => null)), stamps]).then((loaded) => {
      if (!current || current.gen !== myGen) return;
      const outlines = new Map(items.map(({ s, t }, k) => [s.toolId, loaded[k] ? outlineFor(t, s, loaded[k]) : null]));
      const foam = buildFoam({ w, d, thickness, spots, cutDepth: (s) => s.h * DRAWER.cut, outlines });
      foam.group.position.set(0, bottomY, DRAWER.interiorZ);
      content.add(foam.group);
      current.foam = foam;
      paintMarks(highlighted);
      items.forEach(({ s, t }, k) => {
        const model = loaded[k];
        if (!model || t.out) return;
        const f = floorOf(t.id);
        // o modelo já vem na caixa 1×1×1 pela escala e posição dele: quem escala é um suporte
        const holder = new THREE.Group();
        holder.add(model);
        holder.scale.set(...fitScale(model.userData.natural, s)); // deitada e sem deformar
        holder.position.set(s.x, bottomY + f.userData.floorY, DRAWER.interiorZ + s.z);
        if (isSetCase(t.type)) {
          const lid = dressStampCase(model, t); // estampos conforme a caixa; a tampa abre com mouse ou seleção
          holder.userData.lid = lid;
          if (t.id === highlighted) stepLid(lid, true, 1);
        }
        holder.traverse((o) => {
          if (o.isMesh) o.castShadow = true;
          o.userData.toolId = t.id;
        });
        holder.userData.toolModel = true;
        holder.userData.baseY = holder.position.y;
        content.add(holder);
      });
    });
    if (instant) drawer.position.z = drawer.userData.closedZ + DRAWER.slide;
    else animate(drawer, drawer.userData.closedZ + DRAWER.slide, null);
  }

  function closeNow() {
    if (!current) return;
    current.drawer.position.z = current.drawer.userData.closedZ;
    disposeCurrent();
  }

  return {
    open,
    close() {
      finish();
      if (!current) return;
      const closing = current;
      gen++; // modelos que ainda chegarem não entram
      current = { ...closing, gen }; // segue visível enquanto fecha
      openKey = null;
      setFlag(false);
      animate(closing.drawer, closing.drawer.userData.closedZ, () => current?.key === closing.key && disposeCurrent());
    },
    highlight: (toolId) => {
      if (toolId && hoverTag?.userData.toolId === toolId) clearHover();
      paintMarks(toolId);
    },
    // mouse sobre uma ferramenta (ou o recorte dela): mostra o código; null tira
    hover(toolId) {
      liftId = current ? toolId : null;
      if (!current || toolId === highlighted) toolId = null;
      if ((hoverTag?.userData.toolId ?? null) === toolId) return;
      clearHover();
      const t = toolId && current.drawerData.tools.find((x) => x.id === toolId);
      const s = t && current.spots.find((p) => p.toolId === toolId);
      if (!s) return;
      if (!current.foam) return;
      const { foam } = current;
      hoverTag = label(t.code || t.id, "#1f2937");
      hoverTag.userData.hoverTag = true;
      hoverTag.userData.toolId = toolId;
      // um pouco acima do selo "Falta", que fica no mesmo recorte
      hoverTag.position.set(s.x, foam.group.position.y + current.thickness + (t.out ? 0.1 : 0.05), foam.group.position.z + s.z);
      current.content.add(hoverTag);
    },
    // dados novos da mesma gaveta sem mudar o que aparece em 3D (código, nome, calibração): só os selos
    setData(cabinet) {
      if (!current) return;
      const drawerData = cabinet.drawers.find((d) => d.id === current.drawerData.id);
      if (!drawerData) return;
      Object.assign(current, { cabinet, drawerData });
      paintMarks(highlighted);
    },
    // raio do mouse: id da ferramenta (modelo ou recorte) sob ele, ou null
    pick(raycaster) {
      if (!current) return null;
      for (const hit of raycaster.intersectObject(current.content, true)) {
        let o = hit.object;
        while (o && !o.userData.toolId && o !== current.content) o = o.parent;
        if (o?.userData.toolId) return o.userData.toolId;
      }
      return null;
    },
    openId: () => openKey,
    // onde a ferramenta está no mundo, com a gaveta já parada (null enquanto desliza ou o modelo não chegou)
    toolPoint(toolId) {
      if (!current || motion) return null;
      const o = current.content.children.find((c) => c.userData.toolModel && c.userData.toolId === toolId);
      return o ? o.getWorldPosition(new THREE.Vector3()) : null;
    },
    update(dt) {
      // ferramenta sob o mouse sobe um pouco; as outras voltam (aproximação suave, ~0,15 s)
      if (current) {
        const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 25);
        const lifted = liftId;
        for (const o of current.content.children) {
          if (!o.userData.toolModel) continue;
          const target = o.userData.baseY + (o.userData.toolId === lifted ? DRAWER.lift : 0);
          o.position.y += (target - o.position.y) * k;
          if (!o.userData.lid) continue;
          stepLid(o.userData.lid, o.userData.toolId === lifted || o.userData.toolId === highlighted, k);
          markStampSlot(o, o.userData.toolId === highlighted ? stage.stampSlot : null, dt, reducedMotion); // posição escolhida no cartão: marca e estampo puxado
        }
      }
      for (const m of marks) if (m.userData.codeTag) m.visible = !stage.stampSlot;
      if (!motion) return;
      motion.t = Math.min(1, motion.t + dt / DRAWER.seconds);
      motion.drawer.position.z = motion.from + (motion.to - motion.from) * ease(motion.t);
      if (motion.t >= 1) finish();
    },
    dispose() {
      finish();
      closeNow();
      setFlag(false);
    },
  };
}
