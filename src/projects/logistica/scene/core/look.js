import * as THREE from "three";

// Tom de cor e exposição compartilhados pelo pátio e pelo hangar: a troca de tela não dá "pulo".
// AgX: cores menos saturadas e mais próximas de foto que o ACES.
export const LOOK = { toneMapping: THREE.AgXToneMapping, exposure: 1.0 };

export function applyLook(renderer) {
  renderer.toneMapping = LOOK.toneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
}
