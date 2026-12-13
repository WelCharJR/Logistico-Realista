// Conteúdo da caixa do kanban com inércia: o monte de peças é uma massa presa a uma mola.
// A caixa acelera para frente (puxada) e o monte "fica para trás" (inclina para trás); quando ela
// para, ele passa do meio, balança e assenta. Com a caixa aberta inclinada, a gravidade empurra o
// monte para a frente. lean = inclinação do monte (deslocamento do topo por altura, +z = frente).
export const SLOSH = {
  stiffness: 190, // mola (~2,2 balanços por segundo)
  damping: 6.5, // amortecimento (assenta em ~1 s)
  inertia: 0.7, // quanto a aceleração da caixa inclina o monte
  slide: 1.0, // quanto a inclinação da caixa aberta empurra o monte para a frente
  back: -0.2, // limites padrão (a caixa passa os do monte dela: binModel.leanLimits)
  front: 0.25,
  rest: 1e-3,
  maxDt: 0.05,
};

export const createSlosh = () => ({ lean: 0, speed: 0, z: null, v: 0 });

// s: estado; z: posição da caixa ao longo da frente dela (m); tilt: inclinação da frente para baixo
// (rad); dt em s; limits = { back, front } da inclinação. Devolve s.lean.
export function stepSlosh(s, z, tilt, dt, limits = SLOSH) {
  dt = Math.min(SLOSH.maxDt, Math.max(0, dt));
  if (s.z === null || dt === 0) return (s.z = z), s.lean;
  const v = (z - s.z) / dt;
  const accel = (v - s.v) / dt;
  s.z = z;
  s.v = v;
  s.a = accel; // as peças soltas (looseMotion) usam o mesmo tranco
  const target = Math.min(limits.front, tilt * SLOSH.slide);
  const force = -SLOSH.stiffness * (s.lean - target) - SLOSH.damping * s.speed - SLOSH.inertia * accel;
  s.speed += force * dt;
  s.lean += s.speed * dt;
  if (s.lean < limits.back || s.lean > limits.front) {
    s.lean = Math.min(limits.front, Math.max(limits.back, s.lean));
    s.speed *= -0.3; // bateu na parede: volta um pouco
  }
  return s.lean;
}

// parado no lugar de descanso (sem caixa se mexendo e sem balanço)?
export const sloshAtRest = (s, tilt = 0, limits = SLOSH) => Math.abs(s.lean - Math.min(limits.front, tilt * SLOSH.slide)) < SLOSH.rest && Math.abs(s.speed) < SLOSH.rest * 10 && Math.abs(s.v) < 1e-4;
