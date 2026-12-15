import * as THREE from "three";

// Itens da área selecionada: uma moldura achatada no chão em volta de cada um (do tamanho e no giro
// dele), na cor do tipo da área. items: [{ x, z, halfX?, halfZ?, rotation? (graus) }]. Devolve { group, dispose }.
const PAD = 0.3, // folga entre o item e a moldura
  BAND = 0.22; // largura da faixa

function frame(hx, hz) {
  const rect = (w, d) => [new THREE.Vector2(-w, -d), new THREE.Vector2(w, -d), new THREE.Vector2(w, d), new THREE.Vector2(-w, d)];
  const shape = new THREE.Shape(rect(hx + PAD + BAND, hz + PAD + BAND));
  shape.holes.push(new THREE.Path(rect(hx + PAD, hz + PAD).reverse()));
  return new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2); // forma no plano XY -> chão XZ
}

export function buildAreaMarks(items, color) {
  const group = new THREE.Group();
  group.name = "marcas-da-area";
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  for (const { x, z, halfX = 0.6, halfZ = 0.6, rotation = 0 } of items) {
    const mesh = new THREE.Mesh(frame(halfX, halfZ), material);
    mesh.position.set(x, 0.03, z);
    mesh.rotation.y = (rotation * Math.PI) / 180;
    mesh.renderOrder = 2;
    group.add(mesh);
  }
  return {
    group,
    dispose: () => {
      group.children.forEach((m) => m.geometry.dispose());
      material.dispose();
    },
  };
}
