import * as THREE from "three";
import {
  hasModel,
  sanitizeArea,
  sweepAt,
} from "../../../domain/hangar/stationLayout.js";
import { frameRoot, stationFrame, stationParts } from "./frame.js";
import { DS, M } from "./kit.js";

// Estação de montagem: timelapse (a peça é varrida de uma etapa para a outra).

// ---------------- timelapse da montagem ----------------

const PART_MATERIALS = new Set([M.primer, M.alu, M.paint, M.glass]);
const SCAN = new THREE.MeshBasicMaterial({
  color: "#7fb2ff",
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: DS,
  toneMapped: false,
});

// Montagem contínua de 0 a 100%: cada etapa é "varrida" ao longo da peça (do nariz para a cauda,
// ou de baixo para cima na deriva) por um plano de corte; atrás do plano fica a etapa nova, à frente
// a anterior. A camada 0 é só o gabarito (sem peça), para o esqueleto nascer do nada.
//   createTimelapse(area) -> { group, setProgress(p), dispose() } ou null (sem peça para montar)
export function createTimelapse(rawArea) {
  const area = sanitizeArea(rawArea);
  if (!hasModel(area.type) || area.type === "jigs" || !area.points?.length)
    return null;
  const frame = stationFrame(area);
  const group = frameRoot(frame);
  const model = new THREE.Group();
  group.add(model);
  const owned = [];
  const layers = [];
  const addLayer = (stage, onlyJig) => {
    const plane = new THREE.Plane();
    const layer = new THREE.Group();
    for (const { geometry, material } of stationParts({ ...area, stage })) {
      if (onlyJig && PART_MATERIALS.has(material)) continue;
      const m = material.clone();
      m.clippingPlanes = [plane];
      m.clipShadows = true;
      owned.push(m);
      const mesh = new THREE.Mesh(geometry, m);
      mesh.castShadow = mesh.receiveShadow = true;
      layer.add(mesh);
    }
    layer.userData.plane = plane;
    model.add(layer);
    layers.push(layer);
  };
  addLayer("skeleton", true);
  ["skeleton", "skin", "complete"].forEach((st) => addLayer(st, false));

  // eixo da varredura no espaço do modelo
  const box3 = frame.localBox;
  const upward = area.type === "tail";
  const axis = upward ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const lo = (upward ? box3.min.y : box3.min.x) - 0.05,
    hi = (upward ? box3.max.y : box3.max.x) + 0.05;
  const size = box3.getSize(new THREE.Vector3());
  // "frente de montagem": placa azul translúcida que acompanha o plano de corte
  const scanGeo = upward
    ? new THREE.BoxGeometry(size.x, 0.06, size.z)
    : new THREE.BoxGeometry(0.06, box3.max.y + 0.2, size.z);
  const scan = new THREE.Mesh(scanGeo, SCAN);
  if (upward)
    scan.position.set(
      (box3.min.x + box3.max.x) / 2,
      0,
      (box3.min.z + box3.max.z) / 2,
    );
  else
    scan.position.set(0, (box3.max.y + 0.2) / 2, (box3.min.z + box3.max.z) / 2);
  model.add(scan);

  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    dir = new THREE.Vector3(),
    at = new THREE.Vector3();
  let last = { index: 1, f: 0, stage: "skeleton" };
  const setProgress = (p) => {
    const s = sweepAt(p);
    last = s;
    group.updateMatrixWorld(true);
    model.localToWorld(a.copy(axis).multiplyScalar(lo));
    model.localToWorld(b.copy(axis).multiplyScalar(hi));
    dir.subVectors(b, a);
    at.copy(a).addScaledVector(dir, s.f);
    dir.normalize();
    const c = dir.dot(at);
    layers.forEach((layer, i) => {
      const plane = layer.userData.plane;
      layer.visible = i === s.index || i === s.index - 1;
      if (i === s.index)
        plane.set(plane.normal.copy(dir).negate(), c); // mantém o que já foi montado
      else if (i === s.index - 1) plane.set(plane.normal.copy(dir), -c); // e a etapa anterior à frente
    });
    const local = lo + (hi - lo) * s.f;
    if (upward) scan.position.y = Math.max(0.04, local);
    else scan.position.x = local;
    scan.visible = s.f > 0.001 && s.f < 0.999;
  };
  setProgress(0);
  return {
    group,
    setProgress,
    get stage() {
      return last.stage;
    },
    update(time, { reducedMotion = false } = {}) {
      SCAN.opacity = reducedMotion
        ? 0.2
        : 0.16 + 0.1 * (0.5 + 0.5 * Math.sin(time / 140)); // pulso só decorativo
    },
    dispose() {
      owned.forEach((m) => m.dispose());
      scanGeo.dispose();
    },
  };
}
