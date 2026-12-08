import * as THREE from "three";
import { addBox, mat, textTexture } from "../core/theme.js";

// Peças comuns do bloco da parede: materiais, trecho de parede com vãos e placa com nome.
// Coordenadas locais das salas: a parede do hangar em z = 0 e o bloco para +z.
export const BLOCK_COLOR = { wall: "#eef0f3", trim: "#c9ced6", glass: "#9fb6e8", door: "#7a8494", slab: "#d9dde3", steel: "#59616d", rail: "#8a929e", floor: "#e7e9ed", corridor: "#c3d0f5", closed: "#b8bfca" };
export const blockMats = () => ({
  wall: mat(BLOCK_COLOR.wall, { roughness: 0.85 }),
  trim: mat(BLOCK_COLOR.trim, { roughness: 0.7 }),
  glass: mat(BLOCK_COLOR.glass, { roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.5 }),
  door: mat(BLOCK_COLOR.door, { roughness: 0.5 }),
  slab: mat(BLOCK_COLOR.slab, { roughness: 0.8 }),
  steel: mat(BLOCK_COLOR.steel, { roughness: 0.45, metalness: 0.5 }),
  rail: mat(BLOCK_COLOR.rail, { roughness: 0.4, metalness: 0.5 }),
  floor: mat(BLOCK_COLOR.floor, { roughness: 0.9 }),
  corridor: mat(BLOCK_COLOR.corridor, { roughness: 0.9 }),
});
export const T = 0.12; // espessura das divisórias

// Parede ao longo de x (em z), de x0 a x1, altura h a partir de y0, com vãos { a, b, top, sill, kind }:
// kind "door" (folha), "glass" (vidro entre sill e top) ou "open" (vão livre até top).
export function wallRun(g, m, { x0, x1, z, y0, h, openings = [] }) {
  let c = x0;
  const piece = (a, b, ya, yb, material = m.wall, thick = T) => b - a > 0.01 && yb - ya > 0.01 && addBox(g, b - a, yb - ya, thick, (a + b) / 2, y0 + (ya + yb) / 2, z, material, { radius: 0.02 });
  for (const o of [...openings].sort((p, q) => p.a - q.a)) {
    piece(c, o.a, 0, h);
    piece(o.a, o.b, o.top, h); // verga
    if (o.kind === "glass") {
      piece(o.a, o.b, 0, o.sill);
      piece(o.a, o.b, o.sill, o.top, m.glass, 0.05);
    }
    if (o.kind === "door") addBox(g, o.b - o.a, o.top, 0.05, (o.a + o.b) / 2, y0 + o.top / 2, z + 0.04, m.door, { radius: 0.02, cast: false });
    c = o.b;
  }
  piece(c, x1, 0, h);
}

// Texto da placa: até 28 caracteres (letras, não bytes), senão corta com "…".
export function plateText(name) {
  const chars = [...String(name || "")];
  return chars.length <= 28 ? chars.join("") : chars.slice(0, 27).join("") + "…";
}

// Placa branca com o nome, virada para o hangar (para +z local).
export function plate(g, text, x, y, z, w = 2.4) {
  const p = new THREE.Mesh(
    new THREE.PlaneGeometry(w, 0.42),
    new THREE.MeshBasicMaterial({ toneMapped: false, map: textTexture(plateText(text), { width: 640, height: 112, bg: "#ffffff", fg: "#1d2433", font: "700 52px Inter, system-ui, sans-serif", radius: 16 }) }),
  );
  p.position.set(x, y, z);
  g.add(p);
  return p;
}
