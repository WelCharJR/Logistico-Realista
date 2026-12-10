// Folha que se puxa de baixo (celular): três alturas e para qual delas ela vai ao soltar o dedo.
// low em px (só o resumo); mid e full em fração da altura da tela; flick em px/ms (gesto rápido).
export const SHEET = { low: 96, mid: 0.45, full: 0.88, flick: 0.5 };

const ORDER = ["low", "mid", "full"];

// Alturas em px. Sempre em ordem (low < mid < full), mesmo com a tela baixinha (teclado aberto).
export function sheetHeights(viewportH, safeBottom = 0, lowPx = SHEET.low) {
  const cap = viewportH - 24;
  const low = lowPx + safeBottom;
  let mid = Math.max(low + 80, Math.round(viewportH * SHEET.mid));
  let full = Math.max(mid + 80, Math.round(viewportH * SHEET.full));
  mid = Math.max(low + 1, Math.min(mid, cap));
  full = Math.max(mid + 1, Math.min(full, cap));
  return { low, mid, full };
}

// velocity > 0: o dedo subiu. Com embalo vai uma altura no sentido do gesto; senão, a mais perto.
// "closed": soltou abaixo do resumo ou puxou o resumo para baixo (a tela fecha a folha).
export function snapSheet(heights, heightPx, velocity) {
  let near = 0;
  ORDER.forEach((key, i) => {
    if (Math.abs(heights[key] - heightPx) < Math.abs(heights[ORDER[near]] - heightPx)) near = i;
  });
  // perto do resumo e puxando para baixo (ou já abaixo dele): fecha
  if (near === 0 && (velocity <= -SHEET.flick || heightPx < heights.low * 0.75)) return "closed";
  if (Math.abs(velocity) >= SHEET.flick) near = Math.min(ORDER.length - 1, Math.max(0, near + Math.sign(velocity)));
  return ORDER[near];
}
