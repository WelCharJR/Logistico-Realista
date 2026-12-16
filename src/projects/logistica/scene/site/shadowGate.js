// Sombra do pátio só quando algo muda: sem as árvores balançando, quem faz sombra (as cascas dos
// prédios) fica parado quase sempre, e redesenhar o mapa de 4096² a cada quadro custava ~8 ms.
// shadowKey resume posição, giro, escala, visibilidade e transparência de quem faz sombra, mais o
// sol (que acompanha o enquadramento); a chave mudou → o mapa é redesenhado naquele quadro.
export function shadowKey(scene, sun) {
  let key = 0,
    n = 0;
  scene.traverseVisible((o) => {
    if (!o.castShadow || !(o.isMesh || o.isInstancedMesh)) return;
    const e = o.matrixWorld.elements;
    n++;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const opacity = mats.reduce((s, m) => s + (m?.opacity ?? 1) + (m?.transparent ? 0.5 : 0) + (m?.id ?? 0) * 0.017, 0);
    // a geometria entra pela identidade: casca refeita no mesmo lugar (outra altura, docas) tem outra
    key += n * ((o.geometry?.id ?? 0) * 0.013 + e[0] * 1.1 + e[1] * 1.3 + e[2] * 1.7 + e[5] * 1.9 + e[12] * 2.3 + e[13] * 2.9 + e[14] * 3.1 + opacity * 3.7);
    if (o.isInstancedMesh) key += n * (o.count * 4.1 + o.instanceMatrix.version * 4.3);
  });
  const s = sun.position;
  return key + n * 1009 + s.x * 5.3 + s.y * 5.9 + s.z * 6.1;
}
