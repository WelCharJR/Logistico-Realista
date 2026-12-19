import * as THREE from "three";

// Onde a caixa de ferramentas fica na frente da câmera dela (parada na origem, olhando para -z): de
// frente para quem olha, inclinada para mostrar o fundo, com a base logo acima da barra (barPx).
// area: { x, w } em px, o trecho livre da tela (a barra); sem ela, a tela toda.
// shiftPx: quanto a imagem vai para o lado (pela câmera, para a caixa continuar de frente).
// reveal: 1 à vista, 0 inteira abaixo da tela. size: medidas de fora da caixa (m).
// Abertura pequena (14°): quase sem perspectiva, a conta em pixels fica direta.
// topPx: quanto da tela (de baixo para cima) a barra e a caixa ocupam quando à vista.

export const BOX_VIEW = { fov: 14, distance: 8, tilt: THREE.MathUtils.degToRad(56), maxPx: 560, share: 0.5, gap: 16 };

export function frameBox({ w, h, barPx = 0, reveal = 1, size, area }) {
  const { fov, distance, tilt, maxPx, share, gap } = BOX_VIEW;
  const perPx = (2 * distance * Math.tan(THREE.MathUtils.degToRad(fov / 2))) / h; // metros por pixel na distância da caixa
  const sin = Math.sin(tilt), cos = Math.cos(tilt);
  const tall = (size.d * sin + size.h * cos) / size.w; // altura na tela ÷ largura
  const width = Math.max(130, Math.min(maxPx, w * 0.86, area?.w || w, (h * share - barPx - gap) / tall));
  const scale = (width * perPx) / size.w;
  const low = (size.d / 2) * sin * scale; // da origem (meio da base) até o canto de baixo da frente
  const height = width * tall;
  const hidden = (1 - reveal) * (height + barPx + gap * 3);
  const bottom = -(h / 2) * perPx;
  return { x: 0, shiftPx: area ? area.x - w / 2 : 0, y: bottom + (barPx + gap - hidden) * perPx + low, z: -distance, scale, topPx: barPx + gap + height };
}
