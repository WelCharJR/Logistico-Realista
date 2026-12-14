// Ferramenta pendurada no quadro como um pêndulo: o ponto de cima (onde ela está presa) anda junto
// com o mouse no arrasto, e a ferramenta fica para trás, passa do meio, balança e assenta.
// Sem Three.js: a cena só aplica o ângulo (rotação no plano do quadro, + = anti-horário).
export const SWING = {
  gravity: 9.8,
  damping: 2.4, // assenta em ~2 s
  maxAngle: 0.45, // ~26°: não dá a volta no gancho
  maxAccel: 40, // tranco de um quadro para o outro (soltar, voltar ao lugar) dá picos: limita
  maxDt: 0.05,
  rest: 2e-3,
  nudge: 0.7, // empurrãozinho (rad/s) quando o mouse passa por cima
};

export const createSwing = () => ({ angle: 0, speed: 0, x: null, v: 0 });

// s: estado; x: posição (m) do ponto de cima no eixo horizontal do quadro; length: distância do
// ponto de cima até o meio da ferramenta (m); dt em s. Devolve s.angle.
export function stepSwing(s, x, length, dt) {
  dt = Math.min(SWING.maxDt, Math.max(0, dt));
  if (s.x === null || dt === 0) return (s.x = x), s.angle;
  const v = (x - s.x) / dt;
  const a = Math.max(-SWING.maxAccel, Math.min(SWING.maxAccel, (v - s.v) / dt));
  s.x = x;
  s.v = v;
  const L = Math.max(0.05, length);
  // o ponto de cima acelera para a direita: no referencial dele a ferramenta é empurrada para a
  // esquerda, e o meio dela vai para a esquerda (ângulo negativo, horário)
  const accel = -(SWING.gravity / L) * Math.sin(s.angle) - (a / L) * Math.cos(s.angle) - SWING.damping * s.speed;
  s.speed += accel * dt;
  s.angle += s.speed * dt;
  if (Math.abs(s.angle) > SWING.maxAngle) (s.angle = Math.sign(s.angle) * SWING.maxAngle), (s.speed *= -0.3);
  return s.angle;
}

export const nudgeSwing = (s, dir = 1) => (s.speed += SWING.nudge * dir);

export const swingAtRest = (s) => Math.abs(s.angle) < SWING.rest && Math.abs(s.speed) < SWING.rest * 5 && Math.abs(s.v) < 1e-4;
