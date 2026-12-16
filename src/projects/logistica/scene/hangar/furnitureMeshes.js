// Malhas dos móveis que o clique e o toque acertam: gaveteiros, brocários, pescadores e salas.
// Uma lista só para o mouse (pointerInput) e o toque do celular (touchInput), que tinham divergido.
export const furnitureMeshes = (stage) => [
  ...stage.cabinetMeshes.values(),
  ...(stage.brocarioMeshes?.values() || []),
  ...stage.pescadorMeshes.values(),
  ...(stage.roomMeshes?.values() || []),
];
