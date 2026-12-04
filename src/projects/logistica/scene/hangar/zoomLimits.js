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
