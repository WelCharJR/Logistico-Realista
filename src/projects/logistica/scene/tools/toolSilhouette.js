import * as THREE from "three";

// Contorno da ferramenta vista de cima, para recortar a espuma no formato dela (como as espumas
// de controle de FOD). O modelo (na caixa 1×1×1, como sai de toolModels) é escalado como na gaveta
// (scale = [sx, sy, sz]), projetado de cima numa grade fina, engordado pela folga e contornado; fica
// só o contorno de fora (buracos internos, como o vão do cabo, continuam recortados).
// Devolve [[x, z], ...] em metros, no mesmo sistema do modelo na gaveta (centro do recorte), ou null.

export const SILHOUETTE = { cell: 0.0015, clearance: 0.003 };

export const polygonArea = (poly) => poly.reduce((a, [x1, z1], i) => {
  const [x2, z2] = poly[(i + 1) % poly.length];
  return a + (x1 * z2 - x2 * z1) / 2;
}, 0);

export function insidePolygon([x, z], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// triângulos projetados no plano xz, em metros
function projectedTriangles(model, [sx, , sz]) {
  // a escala e a posição do próprio modelo valem (é a normalização para a caixa 1×1×1); o que
  // estiver acima dele (gaveta, cena) não
  model.updateMatrixWorld(true);
  const toRoot = model.parent ? new THREE.Matrix4().copy(model.parent.matrixWorld).invert() : new THREE.Matrix4();
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const tris = [];
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    m.multiplyMatrices(toRoot, o.matrixWorld);
    const pos = o.geometry.attributes.position;
    const index = o.geometry.index;
    const count = index ? index.count : pos.count;
    const at = (k) => {
      v.fromBufferAttribute(pos, index ? index.getX(k) : k).applyMatrix4(m);
      return [v.x * sx, v.z * sz];
    };
    for (let k = 0; k + 2 < count; k += 3) tris.push([at(k), at(k + 1), at(k + 2)]);
  });
  return tris;
}

function rasterize(tris, { cell, clearance }) {
  const pad = clearance + 2 * cell;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const t of tris) for (const [x, z] of t) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  minX -= pad; minZ -= pad;
  const nx = Math.ceil((maxX + pad - minX) / cell), nz = Math.ceil((maxZ + pad - minZ) / cell);
  const grid = new Uint8Array(nx * nz);
  for (const [a, b, c] of tris) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-12) continue; // face vertical: vista de cima é uma linha
    const s = Math.sign(area);
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0], c[0]) - minX) / cell));
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(a[0], b[0], c[0]) - minX) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1], c[1]) - minZ) / cell));
    const j1 = Math.min(nz - 1, Math.ceil((Math.max(a[1], b[1], c[1]) - minZ) / cell));
    const edge = (p, q, x, z) => s * ((q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0])) >= -1e-12;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = minX + (i + 0.5) * cell, z = minZ + (j + 0.5) * cell;
      if (edge(a, b, x, z) && edge(b, c, x, z) && edge(c, a, x, z)) grid[j * nx + i] = 1;
    }
  }
  // folga: engorda por um disco do tamanho da folga
  const r = Math.round(clearance / cell);
  const offsets = [];
  for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (di * di + dj * dj <= r * r + r) offsets.push([di, dj]);
  const out = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!grid[j * nx + i]) continue;
    for (const [di, dj] of offsets) {
      const ii = i + di, jj = j + dj;
      if (ii >= 0 && jj >= 0 && ii < nx && jj < nz) out[jj * nx + ii] = 1;
    }
  }
  return { grid: out, nx, nz, minX, minZ };
}

// bordas entre célula cheia e vazia, com a cheia à esquerda, encadeadas em voltas fechadas
function loops({ grid, nx, nz }) {
  const filled = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && grid[j * nx + i] === 1;
  const edges = new Map(); // "i,j" -> [[i2, j2], ...]
  const add = (a, b) => {
    const k = a[0] + "," + a[1];
    if (!edges.has(k)) edges.set(k, []);
    edges.get(k).push(b);
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!filled(i, j)) continue;
    if (!filled(i, j - 1)) add([i, j], [i + 1, j]);
    if (!filled(i + 1, j)) add([i + 1, j], [i + 1, j + 1]);
    if (!filled(i, j + 1)) add([i + 1, j + 1], [i, j + 1]);
    if (!filled(i - 1, j)) add([i, j + 1], [i, j]);
  }
  const result = [];
  for (const [startKey, list] of edges) {
    while (list.length) {
      const start = startKey.split(",").map(Number);
      const loop = [start];
      let prev = start, cur = list.pop();
      while (cur[0] !== start[0] || cur[1] !== start[1]) {
        loop.push(cur);
        const next = edges.get(cur[0] + "," + cur[1]);
        if (!next?.length) break;
        // esquina dupla (células só se tocando pela ponta): vira à esquerda primeiro
        const din = [cur[0] - prev[0], cur[1] - prev[1]];
        const turn = (p) => din[0] * (p[1] - cur[1]) - din[1] * (p[0] - cur[0]);
        next.sort((p, q) => turn(p) - turn(q));
        prev = cur;
        cur = next.pop();
      }
      result.push(loop);
    }
  }
  return result;
}

function simplify(points, tol) {
  if (points.length < 3) return points;
  let best = 0, at = 0;
  const [a, b] = [points[0], points[points.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-12;
  for (let k = 1; k < points.length - 1; k++) {
    const p = points[k];
    const d = Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len;
    if (d > best) (best = d), (at = k);
  }
  if (best <= tol) return [a, b];
  return [...simplify(points.slice(0, at + 1), tol).slice(0, -1), ...simplify(points.slice(at), tol)];
}

export function toolSilhouette(model, scale, opts = SILHOUETTE) {
  const tris = projectedTriangles(model, scale);
  if (!tris.length) return null;
  const raster = rasterize(tris, opts);
  const outer = loops(raster)
    .map((l) => l.map(([i, j]) => [raster.minX + i * opts.cell, raster.minZ + j * opts.cell]))
    .filter((l) => l.length > 3)
    .sort((p, q) => polygonArea(q) - polygonArea(p))[0];
  if (!outer || polygonArea(outer) <= 0) return null;
  // fecha a volta no ponto mais distante do primeiro e simplifica as duas metades
  const far = outer.reduce((best, p, k) => (Math.hypot(p[0] - outer[0][0], p[1] - outer[0][1]) > Math.hypot(outer[best][0] - outer[0][0], outer[best][1] - outer[0][1]) ? k : best), 0);
  const tol = opts.cell * 0.9;
  const half1 = simplify(outer.slice(0, far + 1), tol);
  const half2 = simplify([...outer.slice(far), outer[0]], tol);
  return [...half1.slice(0, -1), ...half2.slice(0, -1)];
}
