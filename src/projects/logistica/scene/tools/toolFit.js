import * as THREE from "three";

// Ferramenta na gaveta fica deitada: o lado mais fino para cima e o mais comprido ao longo de x
// (vale para os modelos de código e para os GLB, desenhados em qualquer posição). O modelo é
// levado à caixa 1×1×1 (base em y = 0, centrado em x e z) e guarda em userData.natural as
// proporções reais, para a gaveta encaixá-lo no recorte sem esticar nem achatar (fitScale).

const sizeOf = (o) => {
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
};

function layFlat(model) {
  const pivot = new THREE.Group();
  pivot.add(model);
  let s = sizeOf(pivot);
  if (s.z < s.y && s.z <= s.x) pivot.rotation.x = Math.PI / 2; // em pé, de lado: deita sobre o lado
  else if (s.x < s.y && s.x < s.z) pivot.rotation.z = Math.PI / 2; // em pé, de frente
  const outer = new THREE.Group();
  outer.add(pivot);
  s = sizeOf(outer);
  if (s.z > s.x) outer.rotation.y = Math.PI / 2; // comprido ao longo de x
  return outer;
}

export function normalizeTool(model) {
  const flat = layFlat(model);
  flat.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(flat);
  const size = box.getSize(new THREE.Vector3());
  if (![size.x, size.y, size.z].every((n) => n > 0 && Number.isFinite(n))) return null;
  const fitted = new THREE.Group();
  fitted.add(flat);
  fitted.scale.set(1 / size.x, 1 / size.y, 1 / size.z);
  fitted.position.set(-(box.min.x + box.max.x) / (2 * size.x), -box.min.y / size.y, -(box.min.z + box.max.z) / (2 * size.z));
  fitted.updateMatrixWorld(true);
  const max = Math.max(size.x, size.y, size.z);
  fitted.userData.natural = { x: size.x / max, y: size.y / max, z: size.z / max };
  return fitted;
}

// Escala do suporte (modelo na caixa 1×1×1) para caber no recorte w × h × d: o maior tamanho com
// a proporção do modelo, e cada direção pode esticar até FIT_STRETCH para encher o recorte (o
// modelo de código é um pouco mais grosso que a ferramenta real), sem chegar a parecer achatado.
export const FIT_STRETCH = 1.2;
export function fitScale(natural, { w, h, d }) {
  if (!natural) return [w, h, d];
  const s = Math.min(w / natural.x, h / natural.y, d / natural.z);
  return [Math.min(w, s * natural.x * FIT_STRETCH), Math.min(h, s * natural.y * FIT_STRETCH), Math.min(d, s * natural.z * FIT_STRETCH)];
}
