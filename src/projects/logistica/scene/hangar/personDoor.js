import * as THREE from "three";
import { COLORS, addBox, mat } from "../core/theme.js";

// Porta de pessoas: moldura azul, folha cinza e placa verde de saída. Desenhada num plano em z = face
// (coordenadas do grupo), virada para `toward` (+1: olha para +z; −1: para −z). Devolve o grupo.
export function drawPersonDoor(parent, x, face, toward, name = "person-door") {
  const g = new THREE.Group();
  g.name = name;
  const blue = mat(COLORS.blue, { roughness: 0.45, metalness: 0.15 });
  [-1, 1].forEach((s) => addBox(g, 0.2, 2.6, 0.5, x + s * 0.7, 1.3, face, blue, { radius: 0.04 }));
  addBox(g, 1.6, 0.2, 0.5, x, 2.6, face, blue, { radius: 0.04 });
  addBox(g, 1.2, 2.45, 0.08, x, 1.23, face + toward * 0.12, mat("#dfe4ec", { roughness: 0.5 }), { radius: 0.02 });
  addBox(g, 0.5, 0.22, 0.06, x, 3.0, face + toward * 0.22, mat(COLORS.green, { roughness: 0.5 }), { radius: 0.03, cast: false });
  parent.add(g);
  return g;
}
