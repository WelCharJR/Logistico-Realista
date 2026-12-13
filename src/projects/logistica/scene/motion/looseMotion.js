// Peças soltas em cima do monte da caixa do kanban (loosePieces.js): deslizam pela superfície do
// monte, com atrito, batem nas paredes e quicam. Tudo nas medidas locais da caixa (frente = +z).
//   p = { x, y, z, vx, vy, vz, ry, spin, r }   (r = meia largura da peça)
//   push = { az, tilt }: aceleração da caixa ao longo da frente (m/s²) e inclinação da frente para
//          baixo (rad); box = { minX, maxX, minZ, maxZ, ground(z) } (ground = topo do monte em z).
export const LOOSE = {
  gravity: 9.8,
  stick: 0.55, // atrito parado: o monte em rampa e um empurrão fraco não tiram a peça do lugar
  slide: 0.35, // atrito andando
  wall: 0.35, // quanto volta ao bater na parede
  bounce: 0.3, // quanto volta ao cair no monte
  hop: 0.012, // pulinho por m/s² de tranco acima de jolt
  jolt: 12,
  maxPush: 35, // o tranco medido de um quadro para o outro dá picos enormes: limita
  maxHop: 0.55, // pulinho de no máximo ~1,5 cm
  maxDt: 0.05,
};

export function stepLoose(p, push, box, dt, rand = Math.random) {
  dt = Math.min(LOOSE.maxDt, Math.max(0, dt));
  if (!dt) return p;
  const g = LOOSE.gravity;
  push = { ...push, az: Math.max(-LOOSE.maxPush, Math.min(LOOSE.maxPush, push.az)) };
  const floor = box.ground(p.z);
  const onPile = p.y <= floor + 1e-4;
  // na caixa a peça sente o contrário da aceleração dela, mais a gravidade da caixa inclinada
  // e a da rampa do monte (mais alto atrás)
  const slope = (box.ground(p.z + 0.01) - box.ground(p.z - 0.01)) / 0.02;
  let az = -push.az + g * Math.sin(push.tilt) - g * slope;
  if (onPile && Math.hypot(p.vx, p.vz) < 0.02 && Math.abs(az) < LOOSE.stick * g) az = 0; // parada: o empurrão não vence o atrito
  p.vz += az * dt;
  if (onPile) {
    // atrito andando: freia até parar, sem nunca empurrar para o outro lado
    const speed = Math.hypot(p.vx, p.vz);
    const k = speed > 0 ? Math.max(0, speed - LOOSE.slide * g * dt) / speed : 0;
    p.vx *= k;
    p.vz *= k;
    if (Math.abs(push.az) > LOOSE.jolt) p.vy = Math.max(p.vy, Math.min(LOOSE.maxHop, (Math.abs(push.az) - LOOSE.jolt) * LOOSE.hop * (0.5 + rand())));
  }
  if (onPile && p.vy <= 0) p.vy = 0; // apoiada: o monte segura
  else p.vy -= g * dt;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.y += p.vy * dt;
  // paredes: volta com menos força e gira um pouco
  const hit = (lo, hi, k) => {
    if (p[k] < lo || p[k] > hi) {
      p[k] = Math.min(hi, Math.max(lo, p[k]));
      p["v" + k] *= -LOOSE.wall;
      p.spin += (rand() - 0.5) * 8;
    }
  };
  hit(box.minX + p.r, box.maxX - p.r, "x");
  hit(box.minZ + p.r, box.maxZ - p.r, "z");
  const ground = box.ground(p.z);
  if (p.y < ground) {
    p.y = ground;
    p.vy = p.vy < -0.3 ? -p.vy * LOOSE.bounce : 0;
  }
  p.ry += p.spin * dt;
  p.spin *= Math.exp(-dt * 3);
  return p;
}

export const looseAtRest = (p) => Math.hypot(p.vx, p.vz) < 0.01 && Math.abs(p.vy) < 0.01;
