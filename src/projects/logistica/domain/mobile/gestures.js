// Gestos do celular (estilo The Sims Mobile): 1 dedo desliza pelo chão, pinça dá zoom, dois dedos
// girando giram, dois dedos subindo/descendo juntos inclinam. Tudo puro (px de tela → números).
export const TOUCH = { tap: 10, tapMs: 350 };
export const PAN = { factor: 1.1 };
export const TILT = { min: 0.58, max: 6 }; // altura/distância da câmera: ~30° a ~80° do chão

// maxDist: o maior afastamento do dedo durante o toque (um arrasto que volta não vira toque).
export const classifyTouch = ({ dx, dy, ms, maxDist = Math.hypot(dx, dy) }) => (Math.max(maxDist, Math.hypot(dx, dy)) <= TOUCH.tap && ms <= TOUCH.tapMs ? "tap" : "drag");

// O chão acompanha o dedo. Câmera em alvo + (sin a, cos a)·r: dedo para cima traz o alvo para
// perto da câmera; dedo para a direita leva o alvo para a esquerda da tela.
export function panDelta(dxPx, dyPx, angle, radius, viewportH) {
  const k = (radius * PAN.factor) / viewportH;
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  return { dx: (-dxPx * cos - dyPx * sin) * k, dz: (dxPx * sin - dyPx * cos) * k };
}

const mid = ([p, q]) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const dist = ([p, q]) => Math.hypot(q.x - p.x, q.y - p.y);
const ang = ([p, q]) => Math.atan2(q.y - p.y, q.x - p.x);

// prev/next: as duas posições dos dedos no quadro anterior e agora.
export function twoFinger(prev, next) {
  const d0 = dist(prev),
    d1 = dist(next);
  const zoom = d1 > 0 ? d0 / d1 : 1;
  let rotate = ang(next) - ang(prev);
  if (rotate > Math.PI) rotate -= 2 * Math.PI;
  if (rotate < -Math.PI) rotate += 2 * Math.PI;
  const a = mid(prev),
    b = mid(next);
  const pan = { x: b.x - a.x, y: b.y - a.y };
  const dyP = next[0].y - prev[0].y,
    dyQ = next[1].y - prev[1].y;
  const vertical = Math.abs(dyP) > 2 && Math.abs(dyQ) > 2 && Math.sign(dyP) === Math.sign(dyQ) && Math.abs(pan.x) < Math.abs(pan.y);
  if (vertical && Math.abs(zoom - 1) < 0.02 && Math.abs(rotate) < 0.03) return { zoom: 1, rotate: 0, tilt: pan.y, pan: { x: 0, y: 0 } };
  return { zoom, rotate: rotate || 0, tilt: 0, pan: { x: pan.x || 0, y: pan.y || 0 } };
}

export const clampTarget = ({ x, z }, b) => ({ x: Math.min(b.maxX, Math.max(b.minX, x)), z: Math.min(b.maxZ, Math.max(b.minZ, z)) });
export const clampTilt = (t) => Math.min(TILT.max, Math.max(TILT.min, t));
