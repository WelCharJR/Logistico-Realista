import * as THREE from "three";
import { addBox, mat, textTexture } from "../core/theme.js";
import { PESCADOR, pescadorHeight } from "../../domain/pescador/pescador.js";

// Armário pescador: armário baixo de aço, aberto na frente (+z local), com as caixas empilhadas
// (1 = a de baixo). Cada caixa é um grupo (userData.drawerId = id da caixa) que desliza em z, com a
// tampa num pivô na aresta de trás (userData.lid, gira em x). As caixinhas e os nomes só existem
// com a caixa aberta (pescadorControl): uma malha escondida ainda pegaria o clique.

const COLOR = { body: "#5b6b82", feet: "#2a2d33", box: "#2f6fe4", lid: "#9cc0ff", label: "#1d2433" };
const WALL = 0.02;
export const BOX = { w: PESCADOR.w - 2 * WALL - 0.02, d: PESCADOR.d - 0.06, wall: 0.008 };

function addPescadorBox(group, id, y) {
  const box = new THREE.Group();
  const closedZ = 0.01;
  box.position.set(0, y, closedZ);
  const h = PESCADOR.boxH;
  const shell = mat(COLOR.box, { roughness: 0.35, transparent: true, opacity: 0.55 });
  addBox(box, BOX.w, 0.006, BOX.d, 0, -h / 2 + 0.003, 0, shell, { radius: 0.003, cast: false }); // fundo
  for (const sx of [-1, 1]) addBox(box, BOX.wall, h - 0.012, BOX.d, (sx * (BOX.w - BOX.wall)) / 2, 0, 0, shell, { radius: 0.002, cast: false });
  for (const sz of [-1, 1]) addBox(box, BOX.w, h - 0.012, BOX.wall, 0, 0, (sz * (BOX.d - BOX.wall)) / 2, shell, { radius: 0.002, cast: false });
  // tampa: pivô na aresta de trás, em cima; a placa vai para a frente
  const lid = new THREE.Group();
  lid.position.set(0, h / 2, -BOX.d / 2);
  addBox(lid, BOX.w + 0.006, 0.008, BOX.d + 0.006, 0, 0, BOX.d / 2, mat(COLOR.lid, { roughness: 0.3, transparent: true, opacity: 0.7 }), { radius: 0.003, cast: false });
  box.add(lid);
  box.userData = { drawerId: id, closedZ, lid, height: h };
  group.add(box);
  return box;
}

export function buildPescador(pescador) {
  const g = new THREE.Group();
  const n = pescador.boxes.length;
  const H = pescadorHeight(n);
  const body = mat(COLOR.body, { roughness: 0.55, metalness: 0.35 });
  for (const [x, z] of [[-0.27, -0.19], [0.27, -0.19], [-0.27, 0.19], [0.27, 0.19]]) addBox(g, 0.05, PESCADOR.feet, 0.05, x, PESCADOR.feet / 2, z, mat(COLOR.feet), { radius: 0.008 });
  for (const sx of [-1, 1]) addBox(g, WALL, H - PESCADOR.feet, PESCADOR.d, (sx * (PESCADOR.w - WALL)) / 2, PESCADOR.feet + (H - PESCADOR.feet) / 2, 0, body, { radius: 0.006 });
  addBox(g, PESCADOR.w, H - PESCADOR.feet, WALL, 0, PESCADOR.feet + (H - PESCADOR.feet) / 2, -(PESCADOR.d - WALL) / 2, body, { radius: 0.006 });
  addBox(g, PESCADOR.w, PESCADOR.top, PESCADOR.d, 0, H - PESCADOR.top / 2, 0, body, { radius: 0.008 });
  const boxes = pescador.boxes.map((b, i) => {
    const bottom = PESCADOR.feet + i * (PESCADOR.boxH + PESCADOR.gap);
    addBox(g, PESCADOR.w - 2 * WALL, 0.006, PESCADOR.d - WALL, 0, bottom - 0.003, WALL / 2, body, { radius: 0.002, cast: false }); // prateleira
    return addPescadorBox(g, b.id, bottom + PESCADOR.boxH / 2);
  });
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.075),
    new THREE.MeshBasicMaterial({ map: textTexture(pescador.id, { width: 256, height: 64, bg: COLOR.label, font: "700 40px Inter, system-ui, sans-serif" }) }),
  );
  label.rotation.x = -Math.PI / 2;
  label.position.set(0, H + 0.001, 0.08);
  g.add(label);
  g.position.set(pescador.x, 0, pescador.z);
  g.rotation.y = THREE.MathUtils.degToRad(pescador.rotation || 0);
  g.userData = { id: pescador.id, kind: "pescador", boxes, height: H };
  return g;
}

// Forma que obriga a refazer o grupo: número de caixas e formato de cada uma.
export const pescadorShape = (p) => p.boxes.map((b) => b.perSide).join(",");
