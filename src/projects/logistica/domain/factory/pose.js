// Poses entre o pátio (mundo) e o referencial local de um hangar (puro, sem React/Three).
// Giro do prédio: mesma convenção de site.js, em graus, igual a THREE rotation.y:
// mundo = prédio + R(θ)·local, com x' = x·cos + z·sin ; z' = −x·sin + z·cos.

const rad = (b) => (((b.rotation || 0) * Math.PI) / 180);

// Normaliza para −π…π.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function toWorld(b, { x, z }) {
  const r = rad(b);
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: b.x + x * c + z * s, z: b.z - x * s + z * c };
}

export function toLocal(b, { x, z }) {
  const r = rad(b);
  const c = Math.cos(r);
  const s = Math.sin(r);
  const dx = x - b.x;
  const dz = z - b.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

// Convenção de `angle` (viewRef dos dois palcos): a câmera fica em alvo + (sin a, cos a)·raio
// (x, z) e olha para o alvo. Como (sin a, cos a) gira com o prédio (x' = x·cos θ + z·sin θ),
// girar o prédio de +θ soma +θ ao angle: mundo = local + θ; local = mundo − θ.
export function viewToWorld(b, view) {
  const p = toWorld(b, view);
  return { ...view, angle: wrap(view.angle + rad(b)), x: p.x, z: p.z };
}

export function viewToLocal(b, view) {
  const p = toLocal(b, view);
  return { ...view, angle: wrap(view.angle - rad(b)), x: p.x, z: p.z };
}
