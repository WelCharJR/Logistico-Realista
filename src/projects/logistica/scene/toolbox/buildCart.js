import * as THREE from "three";
import { CART } from "../../domain/tools/cartSpot.js";
import { COLORS } from "../core/theme.js";

// Carrinho onde a caixa de ferramentas fica no hangar (m): dois tampos, quatro colunas e rodízios.
// Origem no chão, frente em +z; a caixa assenta em y = CART.h.
export function buildCart() {
  const group = new THREE.Group();
  group.name = "toolCart";
  const box = new THREE.BoxGeometry(1, 1, 1);
  const wheel = new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20).rotateZ(Math.PI / 2);
  const steel = new THREE.MeshStandardMaterial({ color: COLORS.steel, roughness: 0.5, metalness: 0.2 });
  const black = new THREE.MeshStandardMaterial({ color: COLORS.black, roughness: 0.8 });
  const add = (geometry, material, x, y, z, w = 1, h = 1, d = 1) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  };
  const w = CART.halfX * 2, d = CART.halfZ * 2;
  add(box, black, 0, CART.h - 0.015, 0, w, 0.03, d);
  add(box, black, 0, 0.17, 0, w, 0.03, d);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (CART.halfX - 0.025), z = sz * (CART.halfZ - 0.025);
    add(box, steel, x, (CART.h + 0.08) / 2, z, 0.03, CART.h - 0.08, 0.03);
    add(wheel, black, x, 0.05, z);
  }
  return { group, dispose: () => [box, wheel, steel, black].forEach((o) => o.dispose()) };
}
