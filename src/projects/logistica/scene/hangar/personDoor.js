import * as THREE from "three";
import { COLORS, addBox, mat } from "../core/theme.js";
import { dressProp } from "./propModels.js";

// Porta de pessoas: moldura azul, folha cinza e placa verde de saída. Desenhada num plano em z = face
// (coordenadas do grupo), virada para `toward` (+1: olha para +z; −1: para −z). Devolve o grupo.
// O desenho em código (subgrupo "codigo") vira o modelo do Blender porta-pessoas.glb quando carrega.
export function drawPersonDoor(parent, x, face, toward, name = "person-door") {
  const g = new THREE.Group();
  g.name = name;
  const code = new THREE.Group();
  code.name = "codigo";
  code.position.set(x, 0, face);
  if (toward < 0) code.rotation.y = Math.PI;
  g.add(code);
  const blue = mat(COLORS.blue, { roughness: 0.45, metalness: 0.15 });
  [-1, 1].forEach((s) => addBox(code, 0.2, 2.6, 0.5, s * 0.7, 1.3, 0, blue, { radius: 0.04 }));
  addBox(code, 1.6, 0.2, 0.5, 0, 2.6, 0, blue, { radius: 0.04 });
  addBox(code, 1.2, 2.45, 0.08, 0, 1.23, 0.12, mat("#dfe4ec", { roughness: 0.5 }), { radius: 0.02 });
  addBox(code, 0.5, 0.22, 0.06, 0, 3.0, 0.22, mat(COLORS.green, { roughness: 0.5 }), { radius: 0.03, cast: false });
  parent.add(g);
  dressProp(g, "porta-pessoas");
  return g;
}
