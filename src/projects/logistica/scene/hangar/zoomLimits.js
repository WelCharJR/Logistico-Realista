// Limites da distância da câmera ao ponto mirado. No hangar: rodinha/pinça até 9 m e girar
// arrastando até 28 m (como sempre foi). De perto dos gaveteiros (gaveta aberta ou de frente para um) a câmera fica a ~2–3 m: os
// limites do hangar a jogavam para longe ou a prendiam; aí o mínimo é o da gaveta.
export const ZOOM = { min: 9, orbitMin: 28, drawerMin: 0.8 };

export function clampRadius(radius, { maxRadius, closeUp = false, orbit = false }) {
  const min = closeUp ? ZOOM.drawerMin : orbit ? ZOOM.orbitMin : ZOOM.min;
  return Math.max(min, Math.min(maxRadius, radius));
}

// Quanto o arrasto vertical afasta: perto da gaveta, proporcional à distância (senão 10 px = 0,8 m).
export const orbitZoomStep = (dy, radius, closeUp) => dy * 0.08 * (closeUp ? radius / 30 : 1);

// Distância para aproximar de um objeto que caiba na tela. As distâncias de foco (kanban, gaveteiro,
// pescador, caixa) foram acertadas numa tela de PC (16:10), onde o objeto ocupa ~60% da largura e da
// altura. Numa tela mais estreita (celular em pé) ou com a folha do celular cobrindo parte da altura
// (inset, em px), afasta só o bastante para ele caber em ~90% da área livre; nunca aproxima mais
// que o pedido nem afasta mais que 2,6×.
const FIT = { refAspect: 1.6, coverage: 0.6, room: 0.9, max: 2.6 };
export function fitRadius(radius, { width, height, inset = 0 }) {
  const free = height - Math.max(0, inset);
  if (!(width > 0) || !(free > 0)) return radius;
  const wide = (FIT.coverage * FIT.refAspect) / (FIT.room * (width / free)); // caber na largura
  const high = FIT.coverage / (FIT.room * (free / height)); // caber na altura que sobra acima da folha
  return radius * Math.min(FIT.max, Math.max(1, wide, high));
}

// Posição da câmera em relação ao ponto mirado. tilt = altura/distância no chão; a distância total
// fica a mesma ao inclinar (a da vista padrão, tilt 0.9), como uma órbita de verdade. Antes ela
// crescia com a inclinação (até 6× o raio) e passava do alcance da câmera: a cena sumia.
const BASE = Math.hypot(1, 0.9);
// Pixels por metro no ponto mirado (fov em graus, h = altura da tela em px).
export const pxPerMeter = (radius, fov, h) => h / (2 * Math.tan((fov * Math.PI) / 360) * radius * BASE);
export function cameraOffset(angle, radius, tilt) {
  const k = (radius * BASE) / Math.hypot(1, tilt);
  return [Math.sin(angle) * k, tilt * k, Math.cos(angle) * k];
}
