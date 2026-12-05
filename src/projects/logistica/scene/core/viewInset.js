// Folha por cima da cena (celular): desloca a projeção para o centro da vista ficar no meio da
// área livre acima dela. Com y > 0 o recorte desce na imagem cheia, então o conteúdo sobe inset/2.
export function viewOffsetFor(w, h, inset) {
  if (!(inset > 0)) return null;
  return { fullW: w, fullH: h, x: 0, y: Math.round(inset / 2), w, h };
}

// Aplica (ou tira) o deslocamento na câmera.
export function applyViewInset(camera, w, h, inset) {
  const o = viewOffsetFor(w, h, inset);
  if (o) camera.setViewOffset(o.fullW, o.fullH, o.x, o.y, o.w, o.h);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
