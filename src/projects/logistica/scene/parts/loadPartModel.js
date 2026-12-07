import * as THREE from "three";
import { modelSize } from "../../domain/parts/partSource.js";
import { NEUTRAL } from "../../domain/parts/partCode.js";
import { layDown } from "./partGeometry.js";

// Modelo cadastrado (GLB ou STL) baixado da nuvem — o service worker guarda o arquivo para usar
// sem internet. Os carregadores do Three só são baixados quando alguém abre um modelo.
// Devolve a peça já deitada, centrada e em metros, como a gerada pela norma.

async function fetchBuffer(url) {
  let res;
  try {
    res = await fetch(url);
  } catch (err) {
    throw Object.assign(err, { network: true }); // não chegou à nuvem (nem ao arquivo guardado)
  }
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return res.arrayBuffer();
}

async function parse(buffer, format, color) {
  if (format === "stl") {
    const { STLLoader } = await import("three/addons/loaders/STLLoader.js");
    const geometry = new STLLoader().parse(buffer);
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({ color: color || NEUTRAL, metalness: 0.6, roughness: 0.42 });
    return new THREE.Mesh(geometry, material);
  }
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const gltf = await new GLTFLoader().parseAsync(buffer, "");
  if (color) gltf.scene.traverse((o) => o.isMesh && (o.material = new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.42 })));
  return gltf.scene;
}

export async function loadPartModel(url, { path, unit = "mm", color }) {
  const format = String(path).split(".").pop().toLowerCase();
  const object = await parse(await fetchBuffer(url), format, color);
  object.updateMatrixWorld(true);
  const raw = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
  if (!Number.isFinite(raw.x)) throw new Error("modelo sem geometria");
  const size = modelSize([raw.x, raw.y, raw.z], unit);
  // unidade do arquivo → mm (layDown passa de mm para metros)
  const inner = new THREE.Group();
  object.scale.multiplyScalar(unit === "m" ? 1000 : 1);
  inner.add(object);
  return { group: layDown(inner), size };
}
