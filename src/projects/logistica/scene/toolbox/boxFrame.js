import * as THREE from "three";

// Onde a caixa de ferramentas fica na frente da câmera dela (parada na origem, olhando para -z): de
// frente para quem olha, com a gaveta aberta logo acima da barra (barPx).
// size: { w, tall, low } do modelo na tela (buildToolChest): largura, altura com uma gaveta aberta e
// quanto disso fica abaixo da origem dele (m).
// area: { x, w } em px, o trecho livre da tela (a barra); sem ela, a tela toda.
// shiftPx: quanto a imagem vai para o lado (pela câmera, para a caixa continuar de frente).
// reveal: 1 à vista, 0 inteira abaixo da tela.
// Abertura pequena (14°): quase sem perspectiva, a conta em pixels fica direta.
// Tela larga: a caixa encosta na direita da barra e o quadro ou a gaveta fica no vão à esquerda dela,
// spot = { x: centro, w } em px (null: a caixa fica em cima da barra, no meio).
// topPx: quanto da tela (de baixo para cima) a barra e a caixa ocupam quando à vista.

// share: parte da altura da tela que a barra e a caixa podem tomar; deitado (lowScreen) sobra pouca
// altura e a caixa toma quase toda.
export const BOX_VIEW = { fov: 14, distance: 8, maxPx: 560, minPx: 150, share: 0.62, lowScreen: 480, lowShare: 0.8, gap: 24, side: { screen: 900, bar: 560, share: 0.4, edge: 14 } };

export function frameBox({ w, h, barPx = 0, reveal = 1, size, area }) {
  const { fov, distance, maxPx, minPx, gap } = BOX_VIEW;
  const share = h < BOX_VIEW.lowScreen ? BOX_VIEW.lowShare : BOX_VIEW.share;
  const perPx = (2 * distance * Math.tan(THREE.MathUtils.degToRad(fov / 2))) / h; // metros por pixel na distância da caixa
  const tall = size.tall / size.w; // altura na tela ÷ largura
  const { side } = BOX_VIEW;
  const beside = w > side.screen && w > h && area?.w >= side.bar;
  const width = Math.max(minPx, Math.min(maxPx, w * 0.86, (area?.w || w) * (beside ? side.share : 1), (h * share - barPx - gap) / tall));
  const x = !area ? w / 2 : beside ? area.x + area.w / 2 - width / 2 : area.x; // centro da caixa
  const free = x - width / 2 - gap - side.edge;
  const scale = (width * perPx) / size.w;
  const height = width * tall;
  const hidden = (1 - reveal) * (height + barPx + gap * 3);
  const bottom = -(h / 2) * perPx;
  return { x: 0, shiftPx: x - w / 2, spot: beside ? { x: side.edge + free / 2, w: free } : null, y: bottom + (barPx + gap - hidden) * perPx + size.low * scale, z: -distance, scale, topPx: barPx + gap + height };
}
