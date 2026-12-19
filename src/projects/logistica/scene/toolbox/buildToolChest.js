import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { BOX } from "../../domain/tools/toolbox.js";
import { COLORS } from "../core/theme.js";
import { PLACES, createBadges, createKit, createNumber } from "./chestPanel.js";

// Caixa de ferramentas com gavetas (unidade: m), de frente para +z. O grupo não tem inclinação:
// quem usa gira o grupo em x por CHEST_TILT. Origem no centro da base do corpo.
// Corpo: laterais e tampa pretas, frente vermelha com painel (travas e 15 chapinhas) e as frentes
// das gavetas. Cada gaveta tem origem no topo do fundo (content); aberta, desce para a frente do corpo.

export const CHEST_TILT = THREE.MathUtils.degToRad(12);
export const DRAWER_TILT = THREE.MathUtils.degToRad(44);

const W = 0.68, D = 0.41, HZ = D / 2; // corpo
const WALL = 0.014; // lateral: camada de fora (0,010, com alívios) + chapa de dentro
const OUT = 0.01;
const IN_X = W / 2 - WALL; // meio vão interno
const BASE = 0.014;
const PITCH = 0.068, FRONT_H = 0.064, PANEL_H = 0.08;
const FRONT_Z = HZ + 0.004; // face da frente fechada
// gaveta (origem no centro do topo do fundo): bandeja de 0,624 × 0,39, frente de 0,014
const TRAY_X = 0.312, TRAY_BACK = -0.192, FRONT_FACE = 0.198, WALL_UP = 0.048, FRONT_LOW = -0.016;
const CLOSED_Z = FRONT_Z - FRONT_FACE;
// pose aberta: a borda de cima do vão BOX, vista de frente, fica logo abaixo da borda de baixo da frente de baixo
const OPEN_Z = 0.43;
const TOTAL = CHEST_TILT + DRAWER_TILT;
const LOW_EDGE = BASE * Math.cos(CHEST_TILT) - FRONT_Z * Math.sin(CHEST_TILT);
const OPEN_SCREEN = LOW_EDGE - 0.003 - (BOX.h * Math.cos(TOTAL) + (BOX.d / 2) * Math.sin(TOTAL));
const OPEN_Y = (OPEN_SCREEN + OPEN_Z * Math.sin(CHEST_TILT)) / Math.cos(CHEST_TILT);
const SLIDE = 0.4; // até aqui só desliza

const smooth = (u) => u * u * (3 - 2 * u);

// lateral de 2 camadas: a de fora vazada por dois alívios, a de dentro lisa
function sideShape(h) {
  const s = new THREE.Shape();
  s.moveTo(-HZ, 0); s.lineTo(HZ, 0); s.lineTo(HZ, h); s.lineTo(-HZ, h); s.lineTo(-HZ, 0);
  for (const cy of [0.13, h - 0.14]) {
    const w = 0.13, t = 0.05, r = 0.02, p = new THREE.Path();
    p.moveTo(-w + r, cy - t);
    p.lineTo(w - r, cy - t); p.quadraticCurveTo(w, cy - t, w, cy - t + r);
    p.lineTo(w, cy + t - r); p.quadraticCurveTo(w, cy + t, w - r, cy + t);
    p.lineTo(-w + r, cy + t); p.quadraticCurveTo(-w, cy + t, -w, cy + t - r);
    p.lineTo(-w, cy - t + r); p.quadraticCurveTo(-w, cy - t, -w + r, cy - t);
    s.holes.push(p);
  }
  return s;
}

export function buildToolChest({ drawers = 5 } = {}) {
  const n = Math.max(1, Math.floor(drawers));
  const kit = createKit();
  const red = kit.mat(COLORS.red, 0.4, 0.15);
  const black = kit.mat(COLORS.black, 0.75, 0);
  const liner = kit.mat(COLORS.ink, 0.95, 0);
  const alu = kit.mat(COLORS.steel, 0.35, 0.15);
  const chrome = kit.mat(COLORS.steel, 0.25, 0.35);

  const group = new THREE.Group();
  group.name = "toolChest";
  const panelY = BASE + PITCH * n; // base do painel
  const H = panelY + PANEL_H; // altura do corpo
  const lidY = H + 0.015;

  // ---- corpo
  kit.box(group, W, BASE, D, black, 0, BASE / 2, 0);
  kit.box(group, IN_X * 2, H, 0.014, black, 0, H / 2, -HZ + 0.007);
  const wallGeo = new THREE.ExtrudeGeometry(sideShape(H), { depth: OUT, bevelEnabled: false, curveSegments: 5 });
  for (const sx of [-1, 1]) {
    const g = sx > 0 ? wallGeo.clone().rotateY(Math.PI / 2) : wallGeo.clone().rotateY(-Math.PI / 2);
    kit.add(group, g, black, sx * (IN_X + (WALL - OUT)), 0, 0).name = "side";
    kit.box(group, WALL - OUT, H, D, black, sx * (IN_X + (WALL - OUT) / 2), H / 2, 0);
  }
  wallGeo.dispose();
  // tampa e alça
  kit.add(group, new RoundedBoxGeometry(W + 0.012, 0.03, D + 0.02, 2, 0.008), black, 0, lidY, 0).name = "lid";
  for (const sx of [-1, 1]) kit.box(group, 0.022, 0.016, 0.034, black, sx * 0.09, lidY + 0.022, 0);
  kit.add(group, new RoundedBoxGeometry(0.22, 0.014, 0.034, 1, 0.005), black, 0, lidY + 0.037, 0);
  // frente vermelha: colunas laterais, painel com moldura
  for (const sx of [-1, 1]) kit.box(group, 0.012, panelY - BASE, 0.02, red, sx * (IN_X - 0.006), BASE + (panelY - BASE) / 2, HZ - 0.01);
  const panel = kit.box(group, IN_X * 2, PANEL_H, 0.02, red, 0, panelY + PANEL_H / 2, HZ - 0.01);
  panel.name = "panel";
  const cy = panelY + PANEL_H / 2;
  for (const dy of [-1, 1]) kit.box(group, IN_X * 2, 0.008, 0.004, red, 0, cy + dy * (PANEL_H / 2 - 0.004), HZ + 0.002);
  for (const sx of [-1, 1]) kit.box(group, 0.008, PANEL_H - 0.016, 0.004, red, sx * (IN_X - 0.004), cy, HZ + 0.002);
  const badges = createBadges(kit, group, 0, cy, HZ);
  // travas cromadas nas pontas: a alça gira em x (0 = batida, solta = para fora)
  const levers = [-1, 1].map((sx) => {
    kit.box(group, 0.034, 0.058, 0.004, chrome, sx * 0.285, cy, HZ + 0.006);
    kit.box(group, 0.024, 0.01, 0.01, chrome, sx * 0.285, lidY - 0.02, HZ + 0.006);
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.285, cy + 0.026, HZ + 0.012);
    group.add(pivot);
    kit.box(pivot, 0.022, 0.05, 0.004, chrome, 0, -0.025, 0);
    kit.box(pivot, 0.022, 0.006, 0.012, chrome, 0, 0.003, 0.004);
    return pivot;
  });

  // ---- gavetas
  const setters = [];
  const poses = [];
  const list = [];
  const handleGeo = new RoundedBoxGeometry(0.628, 0.012, 0.014, 1, 0.004);
  const trayMid = (TRAY_BACK + FRONT_FACE) / 2;
  for (let i = 0; i < n; i++) {
    const y0 = BASE + PITCH * (n - 1 - i) - FRONT_LOW; // topo do fundo da gaveta fechada
    const g = new THREE.Group();
    g.name = "drawer";
    g.position.set(0, y0, CLOSED_Z);
    group.add(g);
    kit.box(g, TRAY_X * 2, 0.012, FRONT_FACE - TRAY_BACK, red, 0, -0.008, trayMid); // fundo
    kit.box(g, 0.608, 0.002, 0.368, liner, 0, -0.001, 0); // forro
    for (const sx of [-1, 1]) {
      kit.box(g, 0.008, WALL_UP + 0.014, 0.376, red, sx * 0.308, (WALL_UP - 0.014) / 2, -0.004);
      kit.box(g, 0.01, 0.016, 0.3, liner, sx * 0.317, 0, -0.02).name = "rail";
    }
    kit.box(g, TRAY_X * 2, WALL_UP + 0.014, 0.008, red, 0, (WALL_UP - 0.014) / 2, -0.188);
    const content = new THREE.Group();
    content.name = "content";
    g.add(content);
    const front = new THREE.Group();
    front.name = "front";
    front.userData.drawer = i;
    g.add(front);
    kit.box(front, 0.628, FRONT_H, 0.014, red, 0, FRONT_LOW + FRONT_H / 2, FRONT_FACE - 0.007).name = "plate";
    kit.add(front, handleGeo, alu, 0, WALL_UP - 0.006, FRONT_FACE + 0.007).name = "handle";
    setters.push(createNumber(kit, front, 0.27, 0.011, FRONT_FACE));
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
    for (const l of levers) l.rotation.x = -(1 - k) * 0.75;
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
  return { group, drawers: list, setOpen, setLatch, setCounts, setBadges: badges.setBadges, size, dispose: kit.dispose };
}
