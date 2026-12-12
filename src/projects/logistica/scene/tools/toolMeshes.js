import * as THREE from "three";
import { isKnownType } from "../../domain/tools/toolTypes.js";
import { normalizeTool } from "./toolFit.js";

const material = (color, roughness = 0.72) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.12 });

function addBox(group, size, position, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.position.set(...position);
  group.add(mesh);
  return mesh;
}

function addCylinder(group, radiusTop, radiusBottom, length, position, mat, radial = 10) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, length, radial), mat);
  mesh.rotation.z = Math.PI / 2;
  mesh.position.set(...position);
  group.add(mesh);
  return mesh;
}

function addGrip(group, from, to, radius, mat) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const delta = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.8, radius, delta.length(), 8), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  group.add(mesh);
  return mesh;
}

function pistol(type) {
  const group = new THREE.Group();
  const body = material(type === "furadeira" ? 0x46535a : 0x52624f);
  const rubber = material(0x292e30);
  addCylinder(group, 0.18, 0.18, type === "parafusadeira" ? 0.53 : 0.62, [-0.02, 0.72, 0], body, 12);
  addGrip(group, [0.08, 0.62, 0], [-0.12, 0.2, 0], 0.105, body);
  addBox(group, [0.3, 0.12, 0.3], [-0.13, 0.08, 0], rubber);
  addBox(group, [0.1, 0.42, 0.21], [-0.035, 0.38, 0], rubber);
  if (type === "furadeira") {
    const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 0.2, 12), material(0x9aa1a4, 0.42));
    chuck.rotation.z = Math.PI / 2;
    chuck.position.set(0.39, 0.72, 0);
    group.add(chuck);
    addCylinder(group, 0.018, 0.018, 0.18, [0.58, 0.72, 0], rubber, 6);
  } else {
    addCylinder(group, 0.055, 0.055, 0.17, [0.34, 0.72, 0], rubber, 8);
    addCylinder(group, 0.025, 0.025, 0.14, [0.495, 0.72, 0], material(0x9aa1a4), 6);
  }
  return group;
}

function martelete() {
  const group = new THREE.Group();
  const body = material(0x555b51), metal = material(0x9ba1a2, 0.4), rubber = material(0x292e30);
  addCylinder(group, 0.19, 0.19, 0.65, [-0.02, 0.76, 0], body, 12);
  addBox(group, [0.2, 0.25, 0.32], [-0.16, 0.76, 0], rubber);
  addGrip(group, [0.12, 0.63, 0], [-0.1, 0.19, 0], 0.11, body);
  addBox(group, [0.31, 0.12, 0.3], [-0.1, 0.07, 0], rubber);
  addCylinder(group, 0.035, 0.035, 0.34, [0.475, 0.76, 0], metal, 8);
  return group;
}

// martelete de rebitar: cano com regulador atrás, mola-colmeia e estampo na frente, punho com
// gatilho e engate de ar na base
function rivetGun() {
  const group = new THREE.Group();
  const body = material(0x3d4347), metal = material(0x9ba1a2, 0.4), rubber = material(0x292e30);
  addCylinder(group, 0.13, 0.13, 0.6, [-0.03, 0.72, 0], body, 12);
  addCylinder(group, 0.07, 0.07, 0.06, [-0.36, 0.72, 0], metal, 10);
  addCylinder(group, 0.1, 0.1, 0.08, [0.31, 0.72, 0], metal, 12);
  addCylinder(group, 0.115, 0.085, 0.08, [0.39, 0.72, 0], metal, 12);
  addCylinder(group, 0.09, 0.065, 0.07, [0.465, 0.72, 0], metal, 12);
  addCylinder(group, 0.03, 0.03, 0.14, [0.57, 0.72, 0], metal, 8);
  addCylinder(group, 0.05, 0.035, 0.03, [0.655, 0.72, 0], metal, 10);
  addGrip(group, [-0.14, 0.62, 0], [-0.3, 0.16, 0], 0.1, rubber);
  addBox(group, [0.05, 0.13, 0.07], [-0.07, 0.52, 0], metal);
  addGrip(group, [-0.3, 0.16, 0], [-0.33, 0, 0], 0.045, metal);
  return group;
}

function torqueWrench() {
  const group = new THREE.Group();
  const steel = material(0xa2a8a8, 0.38), rubber = material(0x343a3d);
  addCylinder(group, 0.045, 0.045, 0.82, [0, 0.5, 0], steel, 10);
  // cabeça de catraca ~12% do comprimento (como num torquímetro real de 42 cm, cabeça de 5 cm)
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 16), steel);
  head.position.set(0.41, 0.5, 0);
  group.add(head);
  const inset = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.105, 12), rubber);
  inset.position.copy(head.position);
  group.add(inset);
  addCylinder(group, 0.05, 0.05, 0.25, [-0.47, 0.5, 0], rubber, 10);
  return group;
}

function chuckKey() {
  const group = new THREE.Group();
  const steel = material(0x8f989a, 0.42);
  addCylinder(group, 0.065, 0.065, 0.82, [0, 0.5, 0], steel, 8);
  addCylinder(group, 0.045, 0.045, 0.52, [0, 0.5, 0], steel, 8).rotation.z = 0;
  addCylinder(group, 0.075, 0.075, 0.16, [0.48, 0.5, 0], steel, 8);
  for (let i = 0; i < 4; i++) addBox(group, [0.035, 0.08, 0.08], [0.36 + i * 0.045, 0.5, 0], steel);
  return group;
}

// maleta de estampos 250 × 49 × 170 mm (unidade: m): base escura, espuma escura e, em cada recorte,
// uma "sombra" amarela/vermelha com o estampo deitado (eixo em z, hastes alinhadas no fundo)
function rivetSetCase() {
  const group = new THREE.Group();
  const mm = (v) => v / 1000;
  const shell = material(0x23282b), foam = material(0x15181a, 0.95);
  const steel = material(0x9ba1a2, 0.4), shaft = material(0x80878a, 0.4);
  const shadows = [material(0xe0b020, 0.9), material(0xc8322b, 0.9)];
  addBox(group, [mm(250), mm(28), mm(170)], [0, mm(14), 0], shell);
  addBox(group, [mm(244), mm(16), mm(164)], [0, mm(36), 0], foam);
  const axisZ = (mesh) => mesh.rotation.set(Math.PI / 2, 0, 0); // addCylinder gira em z; aqui o eixo vai em z
  // [comprimento total, raio da ponta, plano?]; haste de 38 mm em todos
  const stamps = [[89, 4], [89, 4.5], [89, 5], [89, 5.5], [140, 4.5], [64, 0, true], [76, 0, true]];
  const z0 = -78, tip = 44.6; // início das hastes e topo da sombra (mm)
  stamps.forEach(([total, tipR, flush], i) => {
    // todos no mesmo eixo, meio afundados na espuma; a sombra segue o contorno (no plano, o disco
    // tem a sua, mais larga)
    const x = mm((i - 3) * 33), y = mm(tip + 4);
    const len = total - 38, shadow = shadows[i % 2];
    addBox(group, [mm(18.7), mm(0.6), mm(total + 6)], [x, mm(tip - 0.3), mm(z0 - 3 + (total + 6) / 2)], shadow);
    if (flush) addBox(group, [mm(31.4), mm(0.6), mm(14)], [x, mm(tip - 0.2), mm(z0 + total - 4)], shadow);
    axisZ(addCylinder(group, mm(5.1), mm(5.1), mm(38), [x, y, mm(z0 + 19)], shaft, 6));
    if (flush) {
      axisZ(addCylinder(group, mm(6.35), mm(6.35), mm(len - 8), [x, y, mm(z0 + 38 + (len - 8) / 2)], steel, 8));
      axisZ(addCylinder(group, mm(12.7), mm(12.7), mm(8), [x, y, mm(z0 + total - 4)], steel, 8)); // face em disco
    } else {
      axisZ(addCylinder(group, mm(tipR), mm(6.35), mm(len), [x, y, mm(z0 + 38 + len / 2)], steel, 8)); // afina na ponta
    }
  });
  return group;
}

export function buildToolMesh(type) {
  if (!isKnownType(type)) {
    const group = new THREE.Group();
    addBox(group, [1, 1, 1], [0, 0.5, 0], material(0x888888));
    group.userData.natural = null; // genérica: ocupa o recorte todo
    return group;
  }
  const group = type === "caixa-estampos" ? rivetSetCase() : type === "martelete" ? martelete() : type === "martelete-rebite" ? rivetGun() : type === "torquimetro" ? torqueWrench() : type === "chave-mandril" ? chuckKey() : pistol(type);
  return normalizeTool(group);
}
