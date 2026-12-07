import * as THREE from "three";
import { hasModel, sanitizeArea } from "../../domain/hangar/stationLayout.js";
import {
  frameRoot,
  rawStage,
  stationBox,
  stationFrame,
  stationParts,
} from "./station/frame.js";

// Estação de montagem em 3D: gabarito + peça do avião (KC-390 ou Super Tucano) + entorno.
//   buildStationModel(area) -> THREE.Group posicionado/escalado dentro da área (ou null)
// A peça muda com a etapa: skeleton (estrutura em primer), skin (revestimento parcial), complete (pintada).
// Tudo é feito em código, com medidas aproximadas em metros, e no fim juntado por material.
// As partes ficam em station/ (materiais, formas, gabaritos, aeronaves, estações, caches, timelapse).

export function buildStationModel(rawArea) {
  const area = sanitizeArea(rawArea);
  if (!hasModel(area.type) || !area.points?.length) return null;
  const parts = stationParts(area);
  const model = new THREE.Group();
  for (const { geometry, material } of parts) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    model.add(mesh);
  }
  const frame = stationFrame(area);
  const root = frameRoot(frame);
  root.add(model);
  root.userData.station = {
    type: area.type,
    aircraft: area.aircraft,
    stage: area.stage,
    scale: frame.fitScale,
  };
  return root;
}

// Lugares de trabalho da estação, já na posição da área (coordenadas do mundo), com a direção do olhar.
export function stationSpots(rawArea) {
  const area = sanitizeArea(rawArea);
  if (!hasModel(area.type) || !area.points?.length) return [];
  const { center } = stationBox(area.type, area.aircraft);
  const frame = stationFrame(area);
  const cos = Math.cos(-frame.modelAngle),
    sin = Math.sin(-frame.modelAngle);
  // rotação em torno de y (igual à do grupo): x' = x cos + z sin, z' = -x sin + z cos
  const turn = (x, z) => ({ x: x * cos + z * sin, z: -x * sin + z * cos });
  return rawStage(
    area.type,
    area.aircraft,
    area.type === "jigs" ? "-" : "skeleton",
  ).spots.map((sp) => {
    const p = turn(
      (sp.x - center.x) * frame.fitScale,
      (sp.z - center.z) * frame.fitScale,
    );
    const d = turn(sp.dx, sp.dz);
    return {
      x: frame.rect.cx + p.x,
      y: sp.y * frame.fitScale,
      z: frame.rect.cz + p.z,
      heading: Math.atan2(d.x, d.z),
      kind: sp.kind,
      scale: frame.fitScale,
    };
  });
}

export { STATION_MATERIALS } from "./station/kit.js";
export { mergeByMaterial } from "./station/frame.js";
export { createTimelapse } from "./station/timelapse.js";
