// Tamanho real na tela: o usuário encosta um cartão de crédito (ISO/IEC 7810 ID-1) na tela e ajusta
// o desenho até bater; daí sai quantos px CSS valem 1 mm neste aparelho.

export const CARD = { w: 85.6, h: 53.98 };
export const KEY = "logistico:mm-px";
const RANGE = [2, 30];

const valid = (v) => Number.isFinite(v) && v >= RANGE[0] && v <= RANGE[1];

// edgeMm: a borda do cartão que a pessoa alinhou (a maior, ou a menor em tela estreita).
export function pxPerMmFromCard(cardWidthPx, edgeMm = CARD.w) {
  const v = Math.round((cardWidthPx / edgeMm) * 1e4) / 1e4;
  return valid(v) ? v : null;
}

export function loadCalibration(storage) {
  try {
    const v = Number(storage?.getItem(KEY));
    return valid(v) ? v : null;
  } catch {
    return null;
  }
}

export function saveCalibration(storage, pxPerMm) {
  if (!valid(pxPerMm)) return false;
  try {
    storage.setItem(KEY, String(pxPerMm));
    return true;
  } catch {
    return false;
  }
}

export const realSizePx = (mm, pxPerMm) => mm * pxPerMm;

// A peça deitada (maior lado em x) cabe na área de desenho no tamanho real?
export function fitsScreen([x, y, z], { width, height }, pxPerMm) {
  return x * pxPerMm <= width && Math.max(y, z) * pxPerMm <= height;
}

// Qual borda alinhar: a maior só se couber (com folga) na largura disponível; no celular, a menor.
export const calibrationEdge = (availablePx, pxPerMmGuess) => (CARD.w * pxPerMmGuess <= availablePx - 32 ? CARD.w : CARD.h);
