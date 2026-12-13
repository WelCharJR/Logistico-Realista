import * as THREE from "three";
import { CONTENTS_LAYER, INSIDE, contentsMaterial, pieceGeometry, pileHeight } from "./binModel.js";
import { looseAtRest, stepLoose } from "../motion/looseMotion.js";

// Peças soltas em cima do monte da caixa do kanban puxada (createHoverFx): algumas peças do mesmo
// tipo do monte que deslizam, batem nas paredes e quicam (looseMotion.js). Existem só enquanto a
// caixa está fora da estante; somem quando ela volta e elas param.
const COUNT = 7;

// topo do monte em z, já com a altura da quantidade (buildKanban: escala y a partir do fundo)
const surface = (contents, z) => INSIDE.floor + contents.scale.y * pileHeight(z);

export function addLoose(bin, rand = Math.random) {
  const contents = bin.userData.contents;
  if (!contents?.visible || !contents.userData.full) return null;
  const geometry = pieceGeometry(contents.userData.kind || "nuts");
  const r = Math.min(0.03, geometry.boundingSphere.radius * 0.6);
  const box = { minX: INSIDE.minX, maxX: INSIDE.maxX, minZ: INSIDE.minZ, maxZ: INSIDE.maxZ, ground: (z) => surface(contents, z) + 0.006 };
  const group = new THREE.Group();
  group.name = "soltas";
  const pieces = [];
  for (let i = 0; i < COUNT; i++) {
    const x = box.minX + 0.05 + rand() * (box.maxX - box.minX - 0.1);
    const z = box.minZ + 0.06 + rand() * (box.maxZ - box.minZ - 0.12);
    const p = { x, z, y: box.ground(z), vx: 0, vy: 0, vz: 0, ry: rand() * Math.PI * 2, spin: 0, r };
    const mesh = new THREE.Mesh(geometry, contentsMaterial());
    mesh.layers.set(CONTENTS_LAYER);
    mesh.userData.tilt = [(rand() - 0.5) * 0.6, (rand() - 0.5) * 0.6];
    group.add(mesh);
    pieces.push({ p, mesh });
  }
  bin.add(group);
  const loose = { group, pieces, box };
  place(loose);
  return loose;
}

function place(loose) {
  for (const { p, mesh } of loose.pieces) {
    mesh.position.set(p.x, p.y, p.z);
    mesh.rotation.set(mesh.userData.tilt[0], p.ry, mesh.userData.tilt[1]);
  }
}

// push = { az, tilt } (aceleração da caixa ao longo da frente e inclinação da caixa aberta)
export function stepLooseAll(loose, push, dt, rand = Math.random) {
  for (const { p } of loose.pieces) stepLoose(p, push, loose.box, dt, rand);
  place(loose);
}

export const looseSettled = (loose) => loose.pieces.every(({ p }) => looseAtRest(p));
export const removeLoose = (loose) => loose?.group.parent?.remove(loose.group);
