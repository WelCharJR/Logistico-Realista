import * as THREE from "three";
import { addBox, disposeTree, mat, textTexture } from "../core/theme.js";
import { BOARD } from "../../domain/tools/cabinet.js";

// Quadro de ferramentas de pé (sombra + ganchos): painel branco inclinado BOARD.tilt para trás, faixa
// azul em cima com o código, bandeja embaixo e dois pés. A frente fica para +z local.
// Duas áreas (como as gavetas do gaveteiro, userData.drawerId):
//   "quadro": no plano da face do painel. Origem no pé do painel (meio), x para a direita, y subindo
//     pelo painel (0…BOARD.area.quadro.d), z saindo do painel;
//   "prateleira": no fundo da bandeja (meio), x para a direita, z para a frente, y para cima.
// As ferramentas, as sombras e os ganchos entram nelas (boardTools.js). O desenho do quadro fica num
// grupo "casca", trocado pelo modelo do Blender (public/models/quadro/quadro.glb) quando ele chega.

export const FACE = { y0: 0.62, header: 0.09 }; // pé do painel (y) e a faixa de cima (ao longo do painel)
export const SHELF = { back: { y: 0.5, z: 0.02 }, front: { y: 0.53, z: 0.3 } };
const TILT = THREE.MathUtils.degToRad(BOARD.tilt);
const COLOR = { face: "#f4f5f2", header: "#2f6fed", stand: "#3a4250", shelf: "#d9dde3", mat: "#2a2d33", alert: "#e5484d" };

const models = new Map();
let pending = null;
const baseUrl = () => (import.meta.env?.BASE_URL ?? "/") + "models/quadro/";
function defaultLoad(url) {
  return import("three/examples/jsm/loaders/GLTFLoader.js")
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
    .then((gltf) => gltf.scene);
}
// quadro.glb e gancho.glb (o gancho é usado por boardTools.js)
export function loadBoardModels({ load = defaultLoad, base = baseUrl() } = {}) {
  pending ??= Promise.all(
    ["quadro", "gancho"].map((name) =>
      load(`${base}${name}.glb`)
        .then((loaded) => {
          const model = loaded?.scene ?? loaded;
          if (!model) return;
          model.traverse((o) => {
            if (o.geometry) o.geometry.userData.shared = true;
            for (const m of [o.material].flat()) if (m) m.userData.shared = true;
            if (o.isMesh) o.castShadow = o.receiveShadow = true;
          });
          models.set(name, model);
        })
        .catch(() => {}),
    ),
  ).then(() => undefined);
  return pending;
}
export const boardModel = (name) => models.get(name)?.clone(true) ?? null;
export const resetBoardModels = () => (models.clear(), (pending = null));

// painel, faixa, bandeja e pés em código (enquanto o modelo não chega ou se faltar)
function drawShell(shell) {
  const { w, d } = BOARD.area.quadro;
  const face = new THREE.Group();
  face.position.y = FACE.y0;
  face.rotation.x = -TILT;
  shell.add(face);
  addBox(face, w + 0.04, d + 0.02, 0.02, 0, d / 2, -0.01, mat(COLOR.face, { roughness: 0.35 }), { radius: 0.006 });
  addBox(face, w + 0.04, FACE.header, 0.025, 0, d + FACE.header / 2 + 0.01, -0.012, mat(COLOR.header, { roughness: 0.45 }), { radius: 0.006 });
  const stand = mat(COLOR.stand, { roughness: 0.5, metalness: 0.3 });
  for (const s of [-1, 1]) {
    addBox(face, 0.05, d + 0.35, 0.05, s * 0.64, d / 2 - 0.1, -0.05, stand, { radius: 0.01 });
    addBox(shell, 0.07, 0.05, 0.82, s * 0.64, 0.025, 0.02, stand, { radius: 0.01 });
  }
  const tray = new THREE.Group();
  placeShelf(tray);
  shell.add(tray);
  addBox(tray, w, 0.02, 0.3, 0, -0.01, 0, mat(COLOR.mat, { roughness: 0.9 }), { radius: 0.004 });
  addBox(tray, w, 0.06, 0.02, 0, 0.02, 0.15, mat(COLOR.shelf, { roughness: 0.5 }), { radius: 0.004 });
  addBox(shell, w, FACE.y0 - SHELF.back.y, 0.02, 0, (FACE.y0 + SHELF.back.y) / 2, 0, mat(COLOR.shelf, { roughness: 0.5 }), { radius: 0.004 });
}

// a área "prateleira" e a bandeja de código: no meio do fundo, inclinada (mais baixa junto ao quadro)
function placeShelf(o) {
  const { back, front } = SHELF;
  o.position.set(0, (back.y + front.y) / 2, (back.z + front.z) / 2);
  o.rotation.x = -Math.atan2(front.y - back.y, front.z - back.z);
}

export function buildBoard(cabinet) {
  const g = new THREE.Group();
  const shell = new THREE.Group();
  shell.name = "casca";
  g.add(shell);
  drawShell(shell);
  const face = new THREE.Group();
  face.position.y = FACE.y0;
  face.rotation.x = -TILT;
  face.userData = { drawerId: "quadro", depth: "quadro" };
  const shelf = new THREE.Group();
  placeShelf(shelf);
  shelf.userData = { drawerId: "prateleira", depth: "prateleira" };
  g.add(face, shelf);
  const { d } = BOARD.area.quadro;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.07), new THREE.MeshBasicMaterial({ map: textTexture(cabinet.id, { width: 256, height: 64, font: "700 40px Inter, system-ui, sans-serif" }) }));
  label.position.set(-0.3, d + FACE.header / 2 + 0.01, 0.006);
  face.add(label);
  const alert = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), mat(COLOR.alert, { emissive: COLOR.alert, emissiveIntensity: 0.6 }));
  alert.position.set(0.5, d + FACE.header / 2 + 0.01, 0.006);
  alert.visible = false;
  face.add(alert);
  g.position.set(cabinet.x, 0, cabinet.z);
  g.rotation.y = THREE.MathUtils.degToRad(cabinet.rotation || 0);
  g.userData = { id: cabinet.id, kind: "cabinet", model: "quadro", drawers: [face, shelf], alert };
  dressBoard(g);
  return g;
}

// troca o desenho em código pelo modelo do Blender (se já carregou); uma vez por quadro
export function dressBoard(group) {
  if (group.userData.dressed) return;
  const model = boardModel("quadro");
  const shell = group.getObjectByName("casca");
  if (!model || !shell) return;
  group.userData.dressed = true;
  disposeTree(shell);
  shell.clear();
  shell.add(model);
}
