import { cubicBezier } from "../motion/hoverMotion.js";

// Voo das ferramentas entre a gaveta e a caixa. pose = { position, quaternion, scale }, com a
// ferramenta deitada no eixo dela (y sai da superfície onde ela está apoiada).

export const FLIGHT = { seconds: 0.45, stagger: 0.06, reveal: 0.28, arc: 0.22 };
const ease = cubicBezier(0.5, 0, 0.2, 1); // sai com calma e pousa macio

export function flightPose(from, to, t, arc = FLIGHT.arc) {
  const k = ease(t);
  const position = from.position.clone().lerp(to.position, k);
  position.y += arc * 4 * k * (1 - k);
  return { position, quaternion: from.quaternion.clone().slerp(to.quaternion, k), scale: from.scale + (to.scale - from.scale) * k };
}
