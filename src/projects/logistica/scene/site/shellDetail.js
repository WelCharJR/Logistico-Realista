import * as THREE from "three";
import { patchWallDetail, TILE_M } from "./detailShader.js";
import { COLORS } from "../core/theme.js";

// Textura das cascas em código: telhado à parte (hangar) com "telhado"; o resto opaco com "parede"
// nas laterais e "telhado" no que olha para cima. A faixa azul (cor por vértice) e o vidro
// (transparente) ficam lisos; letreiros (com map) e modelos 3D não são tocados.
const BAND = new THREE.Color(COLORS.blue);

export function applyShellDetail(group, { parede, telhado }) {
  const walk = (o) => {
    if (o.userData.role === "model") return; // modelo 3D: materiais próprios, compartilhados no cache
    o.children.forEach(walk);
    if (!o.isMesh) return;
    const m = o.material;
    if (!m?.isMeshStandardMaterial || m.map || (m.transparent && o.userData.role !== "roof")) return;
    if (o.userData.role === "roof") patchWallDetail(m, telhado ?? parede, telhado ? TILE_M.telhado : TILE_M.parede, { skipColor: BAND });
    else patchWallDetail(m, parede, TILE_M.parede, { top: telhado, topTile: TILE_M.telhado, skipColor: BAND });
  };
  walk(group);
}
