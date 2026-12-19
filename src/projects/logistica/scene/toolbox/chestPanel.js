import * as THREE from "three";
import { COLORS, textTexture } from "../core/theme.js";

// Peças da caixa com gavetas que mudam de estado: kit (geometria/material/textura com dono),
// as 15 chapinhas do painel e os números das frentes. Unidade: m.

export const PLACES = 15;
const ROWS = [8, 7]; // lugares por fileira
const PITCH = 0.05;
const ROW_DY = 0.019;
const R = 0.015; // raio da chapinha
const HOLE_DY = 0.009; // furo (e gancho) acima do centro

// Guarda tudo o que cria, para liberar de uma vez no dispose.
export function createKit() {
  const geos = new Set();
  const mats = new Set();
  const texts = new Map();
  const boxes = new Map();
  const geo = (g) => (geos.add(g), g);
  const mat = (color, roughness = 0.6, metalness = 0) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    mats.add(m);
    return m;
  };
  const add = (parent, g, m, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo(g), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  // caixa de geometria compartilhada por medida
  const box = (parent, w, h, d, m, x, y, z) => {
    const key = [w, h, d].join("|");
    if (!boxes.has(key)) boxes.set(key, new THREE.BoxGeometry(w, h, d));
    return add(parent, boxes.get(key), m, x, y, z);
  };
  // textura de texto: uma por texto
  const text = (s, opts) => {
    if (!texts.has(s)) texts.set(s, textTexture(s, opts));
    return texts.get(s);
  };
  const dispose = () => {
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of texts.values()) t.dispose();
  };
  return { geo, mat, add, box, text, dispose };
}

// posição (x, y) de cada lugar, a partir do centro do painel
export function placeSpots() {
  const spots = [];
  ROWS.forEach((n, r) => {
    for (let k = 0; k < n; k++) spots.push([(k - (n - 1) / 2) * PITCH, r ? -ROW_DY : ROW_DY]);
  });
  return spots;
}

function codeBadges(kit, parent) {
  const shape = new THREE.Shape().absarc(0, 0, R, 0, Math.PI * 2, false);
  shape.holes.push(new THREE.Path().absarc(0, HOLE_DY, 0.0035, 0, Math.PI * 2, true));
  const discGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.003, bevelEnabled: false, curveSegments: 14 });
  const hookGeo = new THREE.CylinderGeometry(0.0028, 0.0028, 0.01, 8).rotateX(Math.PI / 2);
  const metal = kit.mat(COLORS.steel, 0.35, 0.15); // sem reflexo do ambiente, metal de verdade ficaria escuro
  const markGeo = new THREE.CircleGeometry(R, 20);
  const markMat = kit.mat(COLORS.black, 0.9, 0);
  const hookMat = kit.mat(COLORS.steel, 0.4, 0.8);
  const hooked = (x, y, z) => {
    kit.add(parent, markGeo, markMat, x, y, z + 0.0008).name = "mark"; // o lugar vazio aparece de longe
    return { hook: kit.add(parent, hookGeo, hookMat, x, y + HOLE_DY, z + 0.005), disc: kit.add(parent, discGeo, metal, x, y, z + 0.002) };
  };
  return { hooked };
}

function modelBadges(parent, { disc, hook }) {
  const put = (m, x, y, z) => {
    const mesh = new THREE.Mesh(m.geometry, m.material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  return { hooked: (x, y, z) => ({ hook: put(hook, x, y + HOLE_DY, z), disc: put(disc, x, y, z + 0.002) }) };
}

// 15 lugares: marca escura e gancho sempre; chapinha azul (livre) ou amarela (separada) ou nada (com você).
// Origem no centro do painel, z na face do painel. model = { disc, hook } do Blender (as marcas escuras já vêm no
// corpo dele); sem ele, desenho em código.
export function createBadges(kit, parent, x, y, z, model = null) {
  const { hooked } = model ? modelBadges(parent, model) : codeBadges(kit, parent);
  const blue = kit.mat(COLORS.blue, 0.35, 0.15);
  const yellow = kit.mat(COLORS.yellow, 0.5, 0.1);
  const places = placeSpots().map(([dx, dy], p) => {
    const { hook, disc } = hooked(x + dx, y + dy, z);
    hook.name = "hook";
    disc.name = "badge";
    hook.userData.place = disc.userData.place = p;
    return disc;
  });
  return {
    setBadges({ free = 0, drafts = 0, mine = 0 } = {}) {
      const n = (v) => Math.max(0, Math.floor(v) || 0);
      const kinds = [...Array(n(free)).fill("free"), ...Array(n(drafts)).fill("draft"), ...Array(n(mine)).fill("mine")];
      while (kinds.length < PLACES) kinds.push("free");
      places.forEach((disc, p) => {
        const k = kinds[p];
        disc.visible = k !== "mine";
        disc.material = k === "draft" ? yellow : blue;
        disc.userData.badge = k;
      });
    },
  };
}

// Selo escuro com o número da gaveta, na frente (centro x, y; face em z).
export function createNumber(kit, parent, x, y, z) {
  const m = kit.mat("#ffffff", 0.6, 0);
  const seal = kit.add(parent, new THREE.PlaneGeometry(0.036, 0.027), m, x, y, z + 0.0006);
  seal.name = "number";
  const opts = { width: 96, height: 72, bg: COLORS.black, fg: "#ffffff", font: "700 54px Inter, system-ui, sans-serif", radius: 14 };
  return (n) => {
    m.map = kit.text(n > 0 ? String(n) : "–", opts);
  };
}
