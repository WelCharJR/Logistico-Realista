import * as THREE from "three";

// Onde a ferramenta está no hangar, para o voo até a caixa e de volta. Serve para a gaveta aberta e
// para o quadro (as ferramentas dele estão sempre à vista), sem depender de qual vista está aberta:
//   o modelo dela (object); senão o recorte ou a sombra vazia; senão o próprio gaveteiro (exact: false).
// quaternion: a ferramenta deitada na superfície, com y saindo dela. null: gaveteiro fora da cena.

const FACE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); // pendurada no quadro

export function toolPose(stage, { cabinetId, toolId }) {
  const group = stage.cabinetMeshes.get(cabinetId);
  if (!group) return null;
  let model = null;
  let spot = null;
  group.traverse((o) => {
    if (o.userData.toolId !== toolId) return;
    if (o.userData.toolModel) model ??= o;
    else if (!spot && o.isMesh && o.parent?.userData.toolId !== toolId) spot = o;
  });
  if (model) {
    const quaternion = model.parent.getWorldQuaternion(new THREE.Quaternion()).multiply(onFace(model) ? FACE : new THREE.Quaternion()); // sem a tremida nem o balanço
    return { position: model.getWorldPosition(new THREE.Vector3()), quaternion, scale: 1, object: model, exact: true };
  }
  if (spot) {
    const quaternion = spot.parent.getWorldQuaternion(new THREE.Quaternion());
    if (onFace(spot)) quaternion.multiply(FACE);
    return { position: spot.getWorldPosition(new THREE.Vector3()), quaternion, scale: 1, object: null, exact: true };
  }
  const front = group.localToWorld(new THREE.Vector3(0, 0.6, 0.3));
  return { position: front, quaternion: group.getWorldQuaternion(new THREE.Quaternion()), scale: 0.2, object: null, exact: false };
}

function onFace(o) {
  while (o && !o.userData.drawerId) o = o.parent;
  return o?.userData.drawerId === "quadro";
}
