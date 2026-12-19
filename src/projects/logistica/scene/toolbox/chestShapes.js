import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { COLORS } from "../core/theme.js";
import { BASE, D, FRONT_FACE, FRONT_H, FRONT_LOW, HZ, IN_X, LID_FLOOR, LID_Z, OUT, PANEL_H, TRAY_BACK, TRAY_X, W, WALL, WALL_UP, panelBase } from "./chestDims.js";

// A caixa desenhada em código: usada enquanto o modelo do Blender (chestModel.js) não chega, ou se faltar.
// Corpo: laterais e tampa pretas, frente vermelha com painel (travas e 15 chapinhas) e as frentes
// das gavetas.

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

export function codeChest(kit) {
  const red = kit.mat(COLORS.red, 0.4, 0.15);
  const black = kit.mat(COLORS.black, 0.75, 0);
  const liner = kit.mat(COLORS.ink, 0.95, 0);
  const alu = kit.mat(COLORS.steel, 0.35, 0.15);
  const chrome = kit.mat(COLORS.steel, 0.25, 0.35);
  const handleGeo = new RoundedBoxGeometry(0.628, 0.012, 0.014, 1, 0.004);
  const trayMid = (TRAY_BACK + FRONT_FACE) / 2;

  // tudo menos gavetas e chapinhas; devolve as alavancas das travas e a tampa, que gira na dobradiça de trás
  function shell(group, n) {
    const panelY = panelBase(n);
    const H = panelY + PANEL_H; // altura do corpo
    const lidY = H + 0.015;
    kit.box(group, W, BASE, D, black, 0, BASE / 2, 0);
    kit.box(group, IN_X * 2, H, 0.014, black, 0, H / 2, -HZ + 0.007);
    const wallGeo = new THREE.ExtrudeGeometry(sideShape(H), { depth: OUT, bevelEnabled: false, curveSegments: 5 });
    for (const sx of [-1, 1]) {
      const g = sx > 0 ? wallGeo.clone().rotateY(Math.PI / 2) : wallGeo.clone().rotateY(-Math.PI / 2);
      kit.add(group, g, black, sx * (IN_X + (WALL - OUT)), 0, 0).name = "side";
      kit.box(group, WALL - OUT, H, D, black, sx * (IN_X + (WALL - OUT) / 2), H / 2, 0);
    }
    wallGeo.dispose();
    kit.box(group, IN_X * 2, 0.006, D - 0.034, black, 0, panelY + LID_FLOOR - 0.003, LID_Z); // fundo do compartimento da tampa
    const lid = new THREE.Group();
    lid.position.set(0, lidY, -HZ);
    group.add(lid);
    kit.add(lid, new RoundedBoxGeometry(W + 0.012, 0.03, D + 0.02, 2, 0.008), black, 0, 0, HZ).name = "lid";
    for (const sx of [-1, 1]) kit.box(lid, 0.022, 0.016, 0.034, black, sx * 0.09, 0.022, HZ);
    kit.add(lid, new RoundedBoxGeometry(0.22, 0.014, 0.034, 1, 0.005), black, 0, 0.037, HZ);
    // frente vermelha: colunas laterais, painel com moldura
    for (const sx of [-1, 1]) kit.box(group, 0.012, panelY - BASE, 0.02, red, sx * (IN_X - 0.006), BASE + (panelY - BASE) / 2, HZ - 0.01);
    const panel = kit.box(group, IN_X * 2, PANEL_H, 0.02, red, 0, panelY + PANEL_H / 2, HZ - 0.01);
    panel.name = "panel";
    const cy = panelY + PANEL_H / 2;
    for (const dy of [-1, 1]) kit.box(group, IN_X * 2, 0.008, 0.004, red, 0, cy + dy * (PANEL_H / 2 - 0.004), HZ + 0.002);
    for (const sx of [-1, 1]) kit.box(group, 0.008, PANEL_H - 0.016, 0.004, red, sx * (IN_X - 0.004), cy, HZ + 0.002);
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
    return { levers, lid };
  }

  function drawer(g, front) {
    kit.box(g, TRAY_X * 2, 0.012, FRONT_FACE - TRAY_BACK, red, 0, -0.008, trayMid); // fundo
    kit.box(g, 0.608, 0.002, 0.368, liner, 0, -0.001, 0); // forro
    for (const sx of [-1, 1]) {
      kit.box(g, 0.008, WALL_UP + 0.014, 0.376, red, sx * 0.308, (WALL_UP - 0.014) / 2, -0.004);
      kit.box(g, 0.01, 0.016, 0.3, liner, sx * 0.317, 0, -0.02).name = "rail";
    }
    kit.box(g, TRAY_X * 2, WALL_UP + 0.014, 0.008, red, 0, (WALL_UP - 0.014) / 2, -0.188);
    kit.box(front, 0.628, FRONT_H, 0.014, red, 0, FRONT_LOW + FRONT_H / 2, FRONT_FACE - 0.007).name = "plate";
    kit.add(front, handleGeo, alu, 0, WALL_UP - 0.006, FRONT_FACE + 0.007).name = "handle";
  }

  return { shell, drawer, badge: null, lidTop: 0.015, sealZ: FRONT_FACE, setEnvironment() {} };
}
