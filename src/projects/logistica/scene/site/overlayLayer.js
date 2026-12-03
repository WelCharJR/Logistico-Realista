// Camada só de sobreposição (selos, marcas de seleção, rascunho de rua): desenhada numa passada
// própria depois da sombra de contato (GTAO), para não sair escurecida por ela.
export const OVERLAY_LAYER = 2;
export const toOverlay = (o) => {
  o.layers.set(OVERLAY_LAYER);
  return o;
};
