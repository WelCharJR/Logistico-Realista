import * as THREE from "three";
import { addBox, mat, textTexture } from "../core/theme.js";
import { PESCADOR, pescadorHeight } from "../../domain/pescador/pescador.js";

// Armário pescador (como o do Wel): móvel baixo branco, duas portas com puxador, sobre rodízios; as
// caixas pescador ficam deitadas lá dentro, empilhadas umas sobre as outras em duas pilhas (1 e 2
// embaixo, à esquerda e à direita; 3 em cima da 1, 4 em cima da 2...), com folga em cima para
// levantar a pilha (pescadorControl). A frente é +z local.
// Cada porta é um pivô na aresta de fora (userData.door, gira em y). Cada caixa é uma bandeja rasa
// de base escura com uma espinha no meio (userData.drawerId = id da caixa; rows.A/B = z de cada
// fileira de caixinhas, A na frente). As caixinhas e as tampinhas transparentes só existem com a
// caixa aberta (pescadorControl): uma malha escondida ainda pegaria o clique.

const COLOR = { plate: "#f2f3f5", body: "#f2f3f5", edge: "#d9dce1", handle: "#b8bec7", wheel: "#2a2d33", tray: "#3c4a45", spine: "#2c3833", label: "#1d2433" };
const WALL = 0.018;
export const BOX = { w: (PESCADOR.w - 2 * WALL - 0.05) / 2, d: PESCADOR.d - 0.07, spine: 0.022, base: 0.012, rim: PESCADOR.boxH - 0.01 }; // paredes até onde os vidros se apoiam
const COLUMN_X = BOX.w / 2 + 0.012; // centro de cada caixa: -x (esquerda) e +x (direita)

function addDoor(group, side, height) {
  const w = PESCADOR.w / 2 + 0.002; // as duas se cruzam no meio: sem fresta para o clique passar
  const pivot = new THREE.Group(); // aresta de fora, na frente
  pivot.position.set((side * PESCADOR.w) / 2, PESCADOR.feet + height / 2, PESCADOR.d / 2 + 0.009);
  addBox(pivot, w, height - 0.006, 0.016, (-side * w) / 2, 0, 0, mat(COLOR.body, { roughness: 0.45 }), { radius: 0.004 });
  addBox(pivot, 0.12, 0.012, 0.018, -side * (w - 0.1), height / 2 - 0.05, 0.016, mat(COLOR.handle, { roughness: 0.3, metalness: 0.7 }), { radius: 0.005, cast: false });
  pivot.userData = { door: true, side };
  group.add(pivot);
  return pivot;
}

function addTray(group, id, x, y, perSide) {
  const box = new THREE.Group();
  const closedZ = -0.01;
  box.position.set(x, y, closedZ);
  const h = PESCADOR.boxH;
  const tray = mat(COLOR.tray, { roughness: 0.6 });
  addBox(box, BOX.w, BOX.base, BOX.d, 0, -h / 2 + BOX.base / 2, 0, tray, { radius: 0.006, cast: false });
  for (const sx of [-1, 1]) addBox(box, 0.012, BOX.rim, BOX.d, (sx * (BOX.w - 0.012)) / 2, -h / 2 + BOX.rim / 2, 0, tray, { radius: 0.003, cast: false });
  for (const sz of [-1, 1]) addBox(box, BOX.w, BOX.rim, 0.012, 0, -h / 2 + BOX.rim / 2, (sz * (BOX.d - 0.012)) / 2, tray, { radius: 0.003, cast: false });
  addBox(box, BOX.w, BOX.rim, BOX.spine, 0, -h / 2 + BOX.rim / 2, 0, mat(COLOR.spine, { roughness: 0.5 }), { radius: 0.004, cast: false }); // espinha das dobradiças
  const row = (BOX.d - BOX.spine) / 4 + BOX.spine / 2;
  // divisórias entre caixinhas vizinhas (da espinha até a parede), na altura das paredes: os vidros se apoiam nelas
  const cw = (BOX.w - 0.03) / perSide;
  const span = (BOX.d - BOX.spine) / 2 - 0.012;
  let dividers = 0;
  for (const z of [row, -row])
    for (let k = 1; k < perSide; k++, dividers++) addBox(box, 0.006, BOX.rim, span, -BOX.w / 2 + 0.015 + cw * k, -h / 2 + BOX.rim / 2, z, tray, { radius: 0.002, cast: false });
  // número da caixa na frente (a parede virada para fora do armário): organização de quem guarda
  const number = new THREE.Mesh(
    new THREE.PlaneGeometry(0.07, 0.05),
    new THREE.MeshBasicMaterial({ map: textTexture(id, { width: 128, height: 92, bg: COLOR.plate, fg: COLOR.label, radius: 14, font: "800 64px Inter, system-ui, sans-serif" }) }),
  );
  number.position.set(0, -h / 2 + BOX.rim / 2, BOX.d / 2 + 0.0015);
  number.userData.numberOf = id;
  box.add(number);
  box.userData = { dividers, drawerId: id, closedZ, baseY: y, liftKey: { userData: {} }, height: h, rows: { A: row, B: -row } };
  group.add(box);
  return box;
}

export function buildPescador(pescador) {
  const g = new THREE.Group();
  const n = pescador.boxes.length;
  const H = pescadorHeight(n);
  const inner = H - PESCADOR.feet;
  const body = mat(COLOR.body, { roughness: 0.5 });
  // rodízios
  for (const [x, z] of [[-0.38, -0.16], [0.38, -0.16], [-0.38, 0.16], [0.38, 0.16]]) {
    addBox(g, 0.03, 0.05, 0.06, x, 0.03, z, mat(COLOR.wheel, { roughness: 0.7 }), { radius: 0.014 });
    addBox(g, 0.05, 0.02, 0.05, x, PESCADOR.feet - 0.012, z, mat(COLOR.handle, { metalness: 0.6, roughness: 0.4 }), { radius: 0.004, cast: false });
  }
  // caixa do armário: laterais, fundo, base e tampo (a frente são as portas)
  for (const sx of [-1, 1]) addBox(g, WALL, inner, PESCADOR.d, (sx * (PESCADOR.w - WALL)) / 2, PESCADOR.feet + inner / 2, 0, body, { radius: 0.004 });
  addBox(g, PESCADOR.w, inner, WALL, 0, PESCADOR.feet + inner / 2, -(PESCADOR.d - WALL) / 2, mat(COLOR.edge, { roughness: 0.6 }), { radius: 0.004 });
  addBox(g, PESCADOR.w, PESCADOR.floor, PESCADOR.d, 0, PESCADOR.feet + PESCADOR.floor / 2, 0, body, { radius: 0.004 });
  addBox(g, PESCADOR.w + 0.012, PESCADOR.top, PESCADOR.d + 0.012, 0, H - PESCADOR.top / 2, 0, body, { radius: 0.006 });
  const levelBottom = (level) => PESCADOR.feet + PESCADOR.floor + level * (PESCADOR.boxH + PESCADOR.gap);
  const boxes = pescador.boxes.map((b, i) => {
    const level = Math.floor(i / PESCADOR.perLevel);
    const x = i % PESCADOR.perLevel ? COLUMN_X : -COLUMN_X;
    return addTray(g, b.id, x, levelBottom(level) + PESCADOR.boxH / 2, b.perSide);
  });
  const doors = [addDoor(g, -1, inner), addDoor(g, 1, inner)];
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.075),
    new THREE.MeshBasicMaterial({ map: textTexture(pescador.id, { width: 256, height: 64, bg: COLOR.label, font: "700 40px Inter, system-ui, sans-serif" }) }),
  );
  label.rotation.x = -Math.PI / 2;
  label.position.set(0, H + 0.001, 0.1);
  g.add(label);
  g.position.set(pescador.x, 0, pescador.z);
  g.rotation.y = THREE.MathUtils.degToRad(pescador.rotation || 0);
  g.userData = { id: pescador.id, kind: "pescador", boxes, doors, height: H };
  return g;
}

// Forma que obriga a refazer o grupo: número de caixas e formato de cada uma.
export const pescadorShape = (p) => p.boxes.map((b) => b.perSide).join(",");
