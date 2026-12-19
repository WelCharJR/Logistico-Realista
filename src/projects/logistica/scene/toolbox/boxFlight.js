import * as THREE from "three";
import { cubicBezier } from "../motion/hoverMotion.js";

// Voo das ferramentas entre a gaveta e a caixa. pose = { position, quaternion, scale }, com a
// ferramenta deitada no eixo dela (y sai da superfície onde ela está apoiada).

export const FLIGHT = { seconds: 0.45, stagger: 0.06, lid: 0.35, reveal: 0.28, peek: 1.2, arc: 0.22 };
const ease = cubicBezier(0.5, 0, 0.2, 1); // sai com calma e pousa macio

export function flightPose(from, to, t, arc = FLIGHT.arc) {
  const k = ease(t);
  const position = from.position.clone().lerp(to.position, k);
  position.y += arc * 4 * k * (1 - k);
  return { position, quaternion: from.quaternion.clone().slerp(to.quaternion, k), scale: from.scale + (to.scale - from.scale) * k };
}

// Pose do mundo do hangar na câmera da caixa: mesmo ponto da tela, mesmo tamanho aparente, à
// distância dada (a caixa é desenhada por cima, com câmera própria).
const v = new THREE.Vector3();
export function screenPose(pose, main, box, distance) {
  const depth = -v.copy(pose.position).applyMatrix4(main.matrixWorldInverse).z;
  const halfH = Math.tan(THREE.MathUtils.degToRad(box.fov / 2)) * distance;
  const quaternion = main.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(pose.quaternion);
  if (depth < main.near) return { position: new THREE.Vector3(0, -halfH * 1.4, -distance), quaternion, scale: pose.scale };
  v.copy(pose.position).project(main);
  const sameSize = (distance * Math.tan(THREE.MathUtils.degToRad(box.fov / 2))) / (depth * Math.tan(THREE.MathUtils.degToRad(main.fov / 2)));
  const position = v.setZ(0).applyMatrix4(box.projectionMatrixInverse).multiplyScalar(-distance / v.z).clone(); // desfaz também o deslocamento da câmera
  return { position, quaternion, scale: pose.scale * sameSize };
}
