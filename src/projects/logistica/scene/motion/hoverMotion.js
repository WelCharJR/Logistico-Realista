// Matemática do hover das caixas: curva, tween com retarget e física das peças.
// Sem Three.js, para poder ser testada direto no Node.

export const MOTION = {
  pullDistance: 0.28,
  reducedPullDistance: 0.12,
  pullMs: 180,
  // Caixa aberta (clique): sai mais da estante, sobe um pouco e inclina a frente para baixo.
  openDistance: 0.55,
  reducedOpenDistance: 0.3,
  openLift: 0.05,
  openTilt: 0.16,
  openMs: 260, // abaixo de 300 ms: abre num clique repetido
  maxDt: 0.05,
};

// Equivalente ao cubic-bezier() do CSS: recebe o tempo (0..1) e devolve o progresso (0..1).
export function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sampleX = (s) => ((ax * s + bx) * s + cx) * s;
  const sampleY = (s) => ((ay * s + by) * s + cy) * s;
  const slopeX = (s) => (3 * ax * s + 2 * bx) * s + cx;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let s = t;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(s) - t;
      if (Math.abs(err) < 1e-7) return sampleY(s);
      const slope = slopeX(s);
      if (Math.abs(slope) < 1e-6) break;
      s -= err / slope;
    }
    let lo = 0, hi = 1;
    s = t;
    for (let i = 0; i < 40; i++) {
      const x = sampleX(s);
      if (Math.abs(x - t) < 1e-7) break;
      if (t > x) lo = s; else hi = s;
      s = (lo + hi) / 2;
    }
    return sampleY(s);
  };
}

export const easeOut = cubicBezier(0.23, 1, 0.32, 1);

// Tween que pode ser redirecionado a qualquer momento partindo do valor atual.
export const createTween = (value = 0) => ({ from: value, to: value, start: 0, duration: 0 });

export function valueAt(tween, now) {
  if (tween.duration <= 0 || now >= tween.start + tween.duration) return tween.to;
  if (now <= tween.start) return tween.from;
  return tween.from + (tween.to - tween.from) * easeOut((now - tween.start) / tween.duration);
}

export function retarget(tween, to, now, duration) {
  tween.from = valueAt(tween, now);
  tween.to = to;
  tween.start = now;
  tween.duration = duration;
}
