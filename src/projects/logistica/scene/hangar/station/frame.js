import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FOOTPRINT, stationFit } from "../../../domain/hangar/stationLayout.js";
import { BUILDERS } from "./stations.js";

// Estação de montagem: junção por material e os caches (por etapa, moldura comum, peças).

// ---------------- junção por material (menos chamadas de desenho) ----------------

export function mergeByMaterial(group) {
  group.updateMatrixWorld(true);
  const buckets = new Map();
  group.traverse((o) => {
    if (!o.isMesh) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(geo.attributes))
      if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.applyMatrix4(o.matrixWorld);
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(geo);
    o.geometry.dispose();
  });
  const merged = new THREE.Group();
  buckets.forEach((geos, material) => {
    const mesh = new THREE.Mesh(mergeGeometries(geos), material);
    geos.forEach((g) => g.dispose());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    merged.add(mesh);
  });
  return merged;
}

// Cache por tipo + aeronave + etapa: o modelo é montado e juntado uma vez só; as áreas reaproveitam
// as mesmas geometrias (marcadas como compartilhadas, para não serem descartadas com a cena).
const stageCache = new Map();
export function rawStage(type, aircraft, stage) {
  const key = [type, aircraft, type === "jigs" ? "-" : stage].join("|");
  if (!stageCache.has(key)) {
    const local = new THREE.Group();
    BUILDERS[type](local, aircraft, stage);
    stageCache.set(key, {
      local,
      bounds: new THREE.Box3().setFromObject(local),
      spots: local.userData.spots || [],
    });
  }
  return stageCache.get(key);
}
// Moldura comum às três etapas: mesmo centro e mesmo tamanho, para o gabarito não "pular" quando
// a etapa muda e para o timelapse encaixar uma etapa na outra.
const frameCache = new Map();
export function stationBox(type, aircraft) {
  const key = type + "|" + aircraft;
  if (!frameCache.has(key)) {
    const stages =
      type === "jigs" ? ["skeleton"] : ["skeleton", "skin", "complete"];
    const box3 = new THREE.Box3();
    stages.forEach((st) => box3.union(rawStage(type, aircraft, st).bounds));
    frameCache.set(key, {
      center: box3.getCenter(new THREE.Vector3()),
      size: box3.getSize(new THREE.Vector3()),
      box: box3,
    });
  }
  return frameCache.get(key);
}
const modelCache = new Map();
export function stationParts(area) {
  const key = [
    area.type,
    area.aircraft,
    area.type === "jigs" ? "-" : area.stage,
  ].join("|");
  if (!modelCache.has(key)) {
    const { local } = rawStage(area.type, area.aircraft, area.stage);
    const { center } = stationBox(area.type, area.aircraft);
    local.position.set(-center.x, 0, -center.z);
    const merged = mergeByMaterial(local);
    const parts = merged.children.map((mesh) => {
      mesh.geometry.userData.shared = true;
      return { geometry: mesh.geometry, material: mesh.material };
    });
    modelCache.set(key, parts);
  }
  return modelCache.get(key);
}

// Onde e com que escala o modelo entra na área (igual para todas as etapas).
export function stationFrame(area) {
  const { size, center, box: box3 } = stationBox(area.type, area.aircraft);
  const { rect, scale, modelAngle } = stationFit(area);
  // escala pelo tamanho de verdade do conjunto (garante caber mesmo se o desenho passar do previsto)
  const [needL, needW] = FOOTPRINT[area.aircraft][area.type];
  const fitScale = Math.min(
    scale,
    (scale * needL) / Math.max(needL, size.x),
    (scale * needW) / Math.max(needW, size.z),
  );
  const localBox = box3
    .clone()
    .translate(new THREE.Vector3(-center.x, 0, -center.z));
  return { rect, modelAngle, fitScale, localBox };
}
export function frameRoot(frame) {
  const root = new THREE.Group();
  root.scale.setScalar(frame.fitScale);
  root.position.set(frame.rect.cx, 0, frame.rect.cz);
  root.rotation.y = -frame.modelAngle;
  return root;
}
