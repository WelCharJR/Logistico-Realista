import * as THREE from "three";
import { BOX } from "../../domain/tools/toolbox.js";
import { BASE, CHEST_TILT, DRAWER_TILT, FRONT_FACE, FRONT_LOW, FRONT_Z, HZ, PANEL_H, PITCH, UNLATCHED, panelBase } from "./chestDims.js";
import { modelChest } from "./chestModel.js";
import { PLACES, createBadges, createKit, createNumber } from "./chestPanel.js";
import { codeChest } from "./chestShapes.js";

export { CHEST_TILT, DRAWER_TILT };

// Caixa de ferramentas com gavetas (unidade: m), de frente para +z. O grupo não tem inclinação:
// quem usa gira o grupo em x por CHEST_TILT. Origem no centro da base do corpo.
// A aparência vem do modelo do Blender (model, chestModel.js) ou, sem ele, do desenho em código
// (chestShapes.js); os movimentos, as chapinhas e os números são os mesmos. Cada gaveta tem origem no
// topo do fundo (content); aberta, desce para a frente do corpo.

const CLOSED_Z = FRONT_Z - FRONT_FACE;
// pose aberta: a borda de cima do vão BOX, vista de frente, fica logo abaixo da borda de baixo da frente de baixo
const OPEN_Z = 0.43;
const TOTAL = CHEST_TILT + DRAWER_TILT;
const LOW_EDGE = BASE * Math.cos(CHEST_TILT) - FRONT_Z * Math.sin(CHEST_TILT);
const OPEN_SCREEN = LOW_EDGE - 0.003 - (BOX.h * Math.cos(TOTAL) + (BOX.d / 2) * Math.sin(TOTAL));
const OPEN_Y = (OPEN_SCREEN + OPEN_Z * Math.sin(CHEST_TILT)) / Math.cos(CHEST_TILT);
const SLIDE = 0.4; // até aqui só desliza

const smooth = (u) => u * u * (3 - 2 * u);

export function buildToolChest({ drawers = 5, model = null } = {}) {
  const n = Math.max(1, Math.floor(drawers));
  const kit = createKit();
  const look = model ? modelChest(kit, model) : codeChest(kit);
  const group = new THREE.Group();
  group.name = "toolChest";
  const levers = look.shell(group, n);
  const badges = createBadges(kit, group, 0, panelBase(n) + PANEL_H / 2, HZ, look.badge);

  const setters = [];
  const poses = [];
  const list = [];
  for (let i = 0; i < n; i++) {
    const y0 = BASE + PITCH * (n - 1 - i) - FRONT_LOW; // topo do fundo da gaveta fechada
    const g = new THREE.Group();
    g.name = "drawer";
    g.position.set(0, y0, CLOSED_Z);
    group.add(g);
    const content = new THREE.Group();
    content.name = "content";
    const front = new THREE.Group();
    front.name = "front";
    front.userData.drawer = i;
    g.add(content, front);
    look.drawer(g, front);
    setters.push(createNumber(kit, front, 0.27, 0.011, look.sealZ));
    list.push({ content, front });
    poses.push({ g, y0 });
  }

  function setOpen(i, t) {
    const p = poses[i];
    if (!p) return;
    const k = Math.min(1, Math.max(0, t));
    const s = Math.min(1, k / SLIDE);
    const u = k <= SLIDE ? 0 : smooth((k - SLIDE) / (1 - SLIDE));
    p.g.position.set(0, p.y0 + (OPEN_Y - p.y0) * u, CLOSED_Z + (OPEN_Z - CLOSED_Z) * s);
    p.g.rotation.x = DRAWER_TILT * u;
  }
  function setLatch(t) {
    const k = Math.min(1, Math.max(0, t));
    for (const l of levers) l.rotation.x = (1 - k) * UNLATCHED;
  }
  function setCounts(counts = []) {
    setters.forEach((set, i) => set(counts[i] | 0));
  }

  // medidas projetadas de frente (grupo girado CHEST_TILT, uma gaveta aberta)
  function measure() {
    group.rotation.x = CHEST_TILT;
    setOpen(0, 1);
    group.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    group.traverse((o) => {
      const pos = o.isMesh && o.geometry.attributes.position;
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x);
        y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
    });
    group.rotation.x = 0;
    setOpen(0, 0);
    return { w: x1 - x0, tall: y1 - y0, low: Math.max(0, -y0) };
  }

  setCounts([]);
  setLatch(1);
  badges.setBadges({ free: PLACES });
  const size = measure();
  return { group, drawers: list, setOpen, setLatch, setCounts, setBadges: badges.setBadges, setEnvironment: look.setEnvironment, size, model, dispose: kit.dispose };
}
