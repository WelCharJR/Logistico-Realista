import * as THREE from "three";
import { addBox, mat, textTexture } from "../core/theme.js";
import { CABINET } from "../../domain/tools/cabinet.js";
import { toolStatus } from "../../domain/tools/toolStatus.js";
import { disposeTree } from "../core/theme.js";
import { cabinetPart } from "./cabinetModels.js";

// Gaveteiro de oficina (sem marca): corpo laranja, 7 gavetas com frente escura e puxador, pés,
// etiqueta com o código em cima e um ponto vermelho quando falta ferramenta ou há calibração vencida.
// A frente fica para +z local. Cada gaveta é um grupo próprio (userData.drawerId) que desliza em z.
// As peças desenhadas aqui ficam em grupos "casca" (corpo) e "frente" (cada gaveta): quando os
// modelos do Blender chegam (cabinetModels.js), dressCabinet troca só esses grupos.

const COLOR = { body: "#e3672b", front: "#3b4048", handle: "#c9ced6", feet: "#2a2d33", alert: "#e5484d" };
const FRONT_H = { rasa: 0.095, funda: 0.175 };
const GAP = 0.006;
const FEET = 0.08;
const LID = 0.03;
const BODY_FRONT = 0.26; // face da frente do corpo (as gavetas encostam nela fechadas)

const alertGeometry = new THREE.CylinderGeometry(0.045, 0.045, 0.01, 20);
alertGeometry.userData.shared = true;

function addDrawer(group, depth, id, top) {
  const h = FRONT_H[depth];
  const drawer = new THREE.Group();
  drawer.position.set(0, top - h / 2, BODY_FRONT);
  drawer.userData = { drawerId: id, depth, frontHeight: h, closedZ: BODY_FRONT };
  const front = new THREE.Group();
  front.name = "frente";
  addBox(front, 1.04, h - GAP, 0.03, 0, 0, 0.015, mat(COLOR.front, { roughness: 0.45, metalness: 0.3 }), { radius: 0.008 });
  addBox(front, 0.5, 0.018, 0.02, 0, h / 2 - 0.028, 0.04, mat(COLOR.handle, { roughness: 0.3, metalness: 0.8 }), { radius: 0.006, cast: false });
  drawer.add(front);
  group.add(drawer);
  return drawer;
}

export function buildCabinet(cabinet) {
  const g = new THREE.Group();
  const shell = new THREE.Group();
  shell.name = "casca";
  g.add(shell);
  const body = mat(COLOR.body, { roughness: 0.5, metalness: 0.25 });
  for (const [x, z] of [[-0.5, -0.24], [0.5, -0.24], [-0.5, 0.22], [0.5, 0.22]]) addBox(shell, 0.07, FEET, 0.07, x, FEET / 2, z, mat(COLOR.feet), { radius: 0.01 });
  const bodyH = CABINET.h - LID - FEET;
  addBox(shell, CABINET.w, bodyH, BODY_FRONT + CABINET.d / 2, 0, FEET + bodyH / 2, (BODY_FRONT - CABINET.d / 2) / 2, body, { radius: 0.01 });
  addBox(shell, CABINET.w, LID, CABINET.d, 0, CABINET.h - LID / 2, 0, body, { radius: 0.01 });
  let top = CABINET.h - LID - GAP;
  const drawers = CABINET.drawers.map((depth, i) => {
    const d = addDrawer(g, depth, String(i + 1), top);
    top -= FRONT_H[depth] + GAP;
    return d;
  });
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.07),
    new THREE.MeshBasicMaterial({ map: textTexture(cabinet.id, { width: 256, height: 64, font: "700 40px Inter, system-ui, sans-serif" }) }),
  );
  label.rotation.x = -Math.PI / 2;
  label.position.set(-0.3, CABINET.h + 0.001, 0.2);
  g.add(label);
  const alert = new THREE.Mesh(alertGeometry, mat(COLOR.alert, { emissive: COLOR.alert, emissiveIntensity: 0.6 }));
  alert.position.set(0.45, CABINET.h + 0.005, 0.2);
  alert.visible = false;
  g.add(alert);
  g.position.set(cabinet.x, 0, cabinet.z);
  g.rotation.y = THREE.MathUtils.degToRad(cabinet.rotation || 0);
  g.userData = { id: cabinet.id, kind: "cabinet", drawers, alert };
  dressCabinet(g);
  return g;
}

function swap(holder, part) {
  if (!holder || !part) return false;
  disposeTree(holder);
  holder.clear();
  holder.add(part);
  return true;
}

// Troca o desenho em código pelo do Blender (se já carregou); uma vez por gaveteiro.
export function dressCabinet(group) {
  if (group.userData.dressed || !cabinetPart("corpo")) return;
  group.userData.dressed = true;
  swap(group.getObjectByName("casca"), cabinetPart("corpo"));
  for (const drawer of group.userData.drawers) swap(drawer.getObjectByName("frente"), cabinetPart(drawer.userData.depth));
}

// Liga o ponto vermelho se alguma ferramenta tem problema (fora do lugar ou calibração vencida).
export function paintCabinet(group, cabinet, now = Date.now()) {
  const problem = cabinet.drawers.some((d) => d.tools.some((t) => toolStatus(t, now).problem));
  group.userData.alert.visible = problem;
}
