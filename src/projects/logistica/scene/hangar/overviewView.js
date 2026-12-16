// Vista padrão do galpão (sem Three.js nem palco): usada pela câmera do hangar e pelo voo do pátio,
// que mira em cima do teto. Fica à parte para o pátio não depender do palco do hangar.
import { HALL_DEFAULT, hallBounds } from "../../domain/hangar/hallSize.js";

export const DEFAULT_VIEW = { x: 1, z: -7, radius: 52, angle: 0.63 };

// Quanto o galpão é maior que o padrão: usado para afastar a câmera e escalar névoa e sombra.
export const hallScale = (hall) => {
  const { width, depth } = hallBounds(hall);
  return Math.max(1, width / HALL_DEFAULT.width, depth / HALL_DEFAULT.depth);
};
// Vista de abertura: afasta com o tamanho e um pouco mais com a altura (paredes do fundo mais
// altas que 8,5 m entram inteiras no quadro): +2 % do raio por metro acima de 8,5 m.
export const overviewFor = (hall) => {
  const k = hallScale(hall);
  const tall = 1 + Math.max(0, hallBounds(hall).height - HALL_DEFAULT.height) * 0.02;
  return { ...DEFAULT_VIEW, z: DEFAULT_VIEW.z * k, radius: DEFAULT_VIEW.radius * k * tall };
};
