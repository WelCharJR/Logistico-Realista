import * as THREE from "three";
import { BASE, FRONT_FACE, FRONT_LOW, FRONT_Z, HZ, PANEL_H, PITCH, UNLATCHED, panelBase } from "./chestDims.js";
import { modelChest } from "./chestModel.js";
import { PLACES, createBadges, createKit, createNumber } from "./chestPanel.js";
import { codeChest } from "./chestShapes.js";

// Caixa de ferramentas com gavetas (unidade: m), de frente para +z. Origem no centro da base do corpo.
// A aparência vem do modelo do Blender (model, chestModel.js) ou, sem ele, do desenho em código
// (chestShapes.js); os movimentos, as chapinhas e os números são os mesmos. Cada gaveta tem origem no
// topo do fundo (content); aberta, desliza para a frente.

const CLOSED_Z = FRONT_Z - FRONT_FACE;
const SLIDE = 0.41; // quanto a gaveta sai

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
    const g = new THREE.Group();
    g.name = "drawer";
    g.position.set(0, BASE + PITCH * (n - 1 - i) - FRONT_LOW, CLOSED_Z);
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
    poses.push(g);
  }

  function setOpen(i, t) {
    const p = poses[i];
    if (p) p.position.z = CLOSED_Z + SLIDE * Math.min(1, Math.max(0, t));
  }
  function setLatch(t) {
    const k = Math.min(1, Math.max(0, t));
    for (const l of levers) l.rotation.x = (1 - k) * UNLATCHED;
  }
  function setCounts(counts = []) {
    setters.forEach((set, i) => set(counts[i] | 0));
  }

  setCounts([]);
  setLatch(1);
  badges.setBadges({ free: PLACES });
  return { group, drawers: list, setOpen, setLatch, setCounts, setBadges: badges.setBadges, setEnvironment: look.setEnvironment, model, dispose: kit.dispose };
}
