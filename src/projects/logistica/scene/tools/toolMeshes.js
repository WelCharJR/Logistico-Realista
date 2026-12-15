import * as THREE from "three";
import { isKnownType } from "../../domain/tools/toolTypes.js";
import { normalizeTool } from "./toolFit.js";
import { buildStampCase } from "./stampCase.js";
import { stampModel } from "./stampModels.js";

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

// squeezer (rebitadeira de compressão) de reserva, se o GLB não vier: corpo laranja deitado ao
// longo de x, de perfil no plano x-y (o garfo em C, preto, fica na frente e sobe em y)
function squeezer() {
  const group = new THREE.Group();
  const body = material(0xe8731e, 0.5), black = material(0x1d2022), metal = material(0x9ba1a2, 0.4);
  addCylinder(group, 0.085, 0.085, 0.62, [-0.17, 0.12, 0], body, 12);
  addCylinder(group, 0.04, 0.04, 0.1, [-0.53, 0.12, 0], black, 8);
  addBox(group, [0.1, 0.46, 0.17], [0.2, 0.23, 0], black); // costas do C
  addBox(group, [0.26, 0.08, 0.17], [0.32, 0.04, 0], black); // mandíbula de baixo
  addBox(group, [0.26, 0.08, 0.17], [0.32, 0.42, 0], black); // mandíbula de cima
  addBox(group, [0.035, 0.1, 0.035], [0.4, 0.13, 0], metal);
  addBox(group, [0.035, 0.1, 0.035], [0.4, 0.33, 0], metal);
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
  // estampo universal 1/8" encaixado: o colar preso na mola-colmeia e o corpo (Ø 12,7 × 51 mm, na
  // escala do cano de Ø 38 mm) para fora, com a concha da cabeça do MS20470 dash 4 na face
  const real = stampModel("u4"); // o do Blender (89 mm), se já carregou: haste escondida no cano
  if (real) {
    real.scale.setScalar(6.84); // escala do cano: Ø 0,26 aqui = Ø 38 mm de verdade
    real.rotation.y = Math.PI / 2; // eixo +z do estampo para +x
    real.position.set(0.881 - 0.089 * 6.84, 0.72, 0);
    group.add(real);
  } else {
    const set = material(0xb4babb, 0.35);
    addCylinder(group, 0.048, 0.048, 0.03, [0.515, 0.72, 0], set, 10);
    addCylinder(group, 0.04, 0.0435, 0.35, [0.705, 0.72, 0], set, 10);
    const cup = new THREE.Mesh(new THREE.CircleGeometry(0.023, 10), material(0x15181a, 0.9));
    cup.rotation.y = Math.PI / 2; // virada para a frente (+x)
    cup.position.set(0.881, 0.72, 0);
    group.add(cup);
  }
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

// martelo de borracha: cabo comprido e a cabeça atravessada
function mallet() {
  const group = new THREE.Group();
  addCylinder(group, 0.045, 0.05, 0.74, [-0.12, 0.5, 0], material(0x8a6a45), 10);
  addBox(group, [0.18, 0.17, 0.32], [0.34, 0.5, 0], material(0x1f2226, 0.9));
  return group;
}

// tesoura de chapa e alicate de Hi-Lok: dois cabos abrindo para trás e o bico na frente
function plier(grip, jaw) {
  const group = new THREE.Group();
  for (const side of [-1, 1]) addGrip(group, [0.12, 0.5, side * 0.03], [-0.5, 0.5, side * 0.13], 0.035, material(grip));
  addBox(group, [jaw, 0.07, 0.11], [0.12 + jaw / 2, 0.5, 0], material(0x9ba1a2, 0.4));
  return group;
}

export function buildToolMesh(type) {
  if (!isKnownType(type)) {
    const group = new THREE.Group();
    addBox(group, [1, 1, 1], [0, 0.5, 0], material(0x888888));
    group.userData.natural = null; // genérica: ocupa o recorte todo
    return group;
  }
  const group = type === "caixa-estampos" || type === "caixa-squeezer" ? buildStampCase(type) : type === "martelete" ? martelete() : type === "martelete-rebite" ? rivetGun() : type === "squeezer" ? squeezer() : type === "torquimetro" ? torqueWrench() : type === "chave-mandril" ? chuckKey() : type === "martelo-borracha" ? mallet() : type === "tesoura-chapa" ? plier(0xc4302b, 0.32) : type === "alicate-hilok" ? plier(0xe07a1f, 0.24) : pistol(type);
  return normalizeTool(group);
}
