import * as THREE from "three";
import { fieldLayout, rng } from "./fieldLayout.js";
import { patchGroundDetail, TILE_M } from "./detailShader.js";

// Paisagem em volta da fábrica: um chão bem maior que o pátio, com plantações pintadas num canvas,
// que some na névoa do horizonte. Desenhado antes de tudo e sem gravar profundidade, então o
// gramado, o terreno e os prédios sempre ficam por cima (sem disputar profundidade de longe).
// Sem navegador (testes em node) fica uma cor lisa.

export const GRASS_COLOR = "#6f8f4c";
const BASE = "#7c8f55";
const TILT = (-12 * Math.PI) / 180; // a grade das plantações não acompanha os eixos da fábrica

const canDraw = () => typeof document !== "undefined";

function paintFields(size, seed) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  g.fillStyle = BASE;
  g.fillRect(0, 0, size, size);
  g.save();
  g.translate(size / 2, size / 2);
  g.rotate(TILT);
  const span = size * 1.5; // a grade girada ainda cobre os cantos
  g.translate(-span / 2, -span / 2);
  const gap = Math.max(1, size / 900); // estradas de terra entre os talhões
  for (const f of fieldLayout(seed, { cols: 22, rows: 22 })) {
    g.fillStyle = f.color;
    g.fillRect(f.x * span + gap, f.y * span + gap, f.w * span - 2 * gap, f.h * span - 2 * gap);
  }
  g.restore();
  // Textura miúda: pontos claros e escuros para a cor não ficar chapada.
  const rand = rng(seed + 11);
  for (let i = 0; i < size * 40; i++) {
    const a = rand() * 0.08;
    g.fillStyle = rand() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    const s = 1 + rand() * 2;
    g.fillRect(rand() * size, rand() * size, s, s);
  }
  return c;
}

// Pinta por cima o miolo (área da fábrica) em grama, com borda suave para emendar nas plantações.
function paintSite(canvas, { cx, cz, w, d }, extent) {
  const g = canvas.getContext("2d");
  const k = canvas.width / extent;
  const px = canvas.width / 2 + cx * k;
  const pz = canvas.height / 2 + cz * k;
  const pw = w * k;
  const pd = d * k;
  g.save();
  g.filter = `blur(${Math.max(2, pw * 0.02)}px)`;
  g.fillStyle = GRASS_COLOR;
  g.fillRect(px - pw / 2, pz - pd / 2, pw, pd);
  g.restore();
}

export function createLandscape(parent, { seed = 7, assets = null } = {}) {
  const material = new THREE.MeshStandardMaterial({ color: canDraw() ? "#ffffff" : BASE, roughness: 1, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.06;
  mesh.renderOrder = -3;
  mesh.name = "landscape";
  parent.add(mesh);
  let key = null;
  let disposed = false;
  // a mesma grama do pátio (textura e manchas) por cima do canvas: as cores dos talhões continuam,
  // e na emenda com o gramado do pátio os dois ficam iguais
  const ready = assets
    ? assets.texture("grama").then((set) => {
        if (!disposed) patchGroundDetail(material, [set], [TILE_M.grama], { antiTile: true });
      })
    : Promise.resolve();

  return {
    mesh,
    ready,
    // bounds: retângulo do pátio. A paisagem tem 3× o pátio (mínimo 30 km) e fica centrada nele.
    sync(bounds) {
      const w = bounds.maxX - bounds.minX;
      const d = bounds.maxZ - bounds.minZ;
      const extent = Math.max(30000, Math.max(w, d) * 3); // grande: o chão do HDRI não aparece no horizonte
      const cx = (bounds.minX + bounds.maxX) / 2;
      const cz = (bounds.minZ + bounds.maxZ) / 2;
      const next = [Math.round(extent), Math.round(cx), Math.round(cz), Math.round(w), Math.round(d)].join("|");
      if (next === key) return;
      key = next;
      mesh.scale.set(extent, extent, 1);
      mesh.position.x = cx;
      mesh.position.z = cz;
      if (!canDraw()) return;
      const canvas = paintFields(4096, seed);
      // anel de grama bem além do gramado do pátio (80 m): a emenda fica dentro da grama lisa
      paintSite(canvas, { cx: 0, cz: 0, w: w + 700, d: d + 700 }, extent);
      material.map?.dispose();
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      material.map = tex;
      material.needsUpdate = true;
    },
    dispose() {
      disposed = true;
      material.map?.dispose();
      material.dispose();
      mesh.geometry.dispose();
      mesh.removeFromParent();
    },
  };
}
