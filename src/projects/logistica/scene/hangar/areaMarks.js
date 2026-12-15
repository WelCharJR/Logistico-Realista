import * as THREE from "three";

// Itens da área selecionada: um anel achatado no chão em volta de cada um, na cor do tipo da área.
// items: [{ x, z }] (itemsInArea). Devolve { group, dispose }.
const RING = new THREE.RingGeometry(0.95, 1.2, 40).rotateX(-Math.PI / 2);

export function buildAreaMarks(items, color) {
  const group = new THREE.Group();
  group.name = "marcas-da-area";
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false });
  for (const { x, z } of items) {
    const ring = new THREE.Mesh(RING, material);
    ring.position.set(x, 0.03, z);
    ring.renderOrder = 2;
    group.add(ring);
  }
  return { group, dispose: () => material.dispose() }; // a geometria é compartilhada
}
