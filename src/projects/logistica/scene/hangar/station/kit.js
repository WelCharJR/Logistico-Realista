import * as THREE from "three";
import { COLORS, mat } from "../../core/theme.js";

// Estação de montagem: materiais e peças básicas (caixa, viga, tubo, lugar de operador).

export const DS = THREE.DoubleSide;
export const M = {
  jig: mat(COLORS.blue, { roughness: 0.45, metalness: 0.25 }),
  jigDark: mat(COLORS.blueDark, { roughness: 0.5, metalness: 0.25 }),
  pad: mat(COLORS.yellow, { roughness: 0.5 }),
  primer: mat("#b3c26b", { roughness: 0.55, metalness: 0.1, side: DS }),
  alu: mat("#c5ccd5", { roughness: 0.3, metalness: 0.75, side: DS }),
  paint: mat("#7b8691", { roughness: 0.5, metalness: 0.2, side: DS }),
  dark: mat("#363d4b", { roughness: 0.6 }),
  glass: mat("#86a9d6", { roughness: 0.08, metalness: 0.4, side: DS }),
  deck: mat("#dde3eb", { roughness: 0.75 }),
  steel: mat(COLORS.steel, { roughness: 0.4, metalness: 0.35 }),
  red: mat("#d64a3d", { roughness: 0.45 }),
  rubber: mat(COLORS.rubber, { roughness: 0.8 }),
};
export const STATION_MATERIALS = M;

// ---------------- utilitários ----------------

export const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1);
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function put(
  group,
  geometry,
  material,
  { position, quaternion, scale } = {},
) {
  const mesh = new THREE.Mesh(geometry, material);
  if (position) mesh.position.copy(position);
  if (quaternion) mesh.quaternion.copy(quaternion);
  if (scale) mesh.scale.copy(scale);
  group.add(mesh);
  return mesh;
}
// Lugar onde um operador pode ficar: posição e direção para onde ele olha (no plano).
export function spot(g, x, y, z, dx, dz, kind = "platform") {
  (g.userData.spots ??= []).push({ x, y, z, dx, dz, kind });
}
export const box = (g, w, h, d, x, y, z, m) =>
  put(g, new THREE.BoxGeometry(w, h, d), m, { position: v3(x, y, z) });

// Viga de seção w x h entre dois pontos; `up` define para onde aponta a altura da seção.
export function beam(g, a, b, w, h, m, up = Y) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-4) return;
  dir.normalize();
  let side = new THREE.Vector3().crossVectors(dir, up);
  if (side.lengthSq() < 1e-6)
    side = new THREE.Vector3().crossVectors(dir, X.clone().equals(dir) ? Z : X);
  side.normalize();
  const upv = new THREE.Vector3().crossVectors(side, dir).normalize();
  const q = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(dir, upv, side),
  );
  put(g, new THREE.BoxGeometry(len, h, w), m, {
    position: a.clone().add(b).multiplyScalar(0.5),
    quaternion: q,
  });
}
// Tubo (cilindro) entre dois pontos.
export function tube(g, a, b, r, m, seg = 6) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-4) return;
  const q = new THREE.Quaternion().setFromUnitVectors(Y, dir.normalize());
  put(g, new THREE.CylinderGeometry(r, r, len, seg, 1, true), m, {
    position: a.clone().add(b).multiplyScalar(0.5),
    quaternion: q,
  });
}
