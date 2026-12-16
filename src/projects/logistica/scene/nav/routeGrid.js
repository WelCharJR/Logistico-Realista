// Grade da rota a pé: o chão do hangar em células, com estantes bloqueadas e estradas marcadas.
// Sem Three.js (testável no Node). route.js monta a rota sobre ela.

export const ROUTE = {
  cell: 0.5, // tamanho da célula da grade (m)
  rackHalfX: 2.7, // meia largura da estante (5,4 m)
  rackHalfZ: 0.78, // meia profundidade (1,55 m)
  clearance: 0.45, // folga para o corpo da pessoa
  wallMargin: 0.9, // distância mínima das paredes
  approach: 1.1, // onde a pessoa para, à frente da face da estante
  walkSpeed: 1.3, // m/s, passo normal
  roadFactor: 0.5, // custo de andar na estrada (0.5 = vale um desvio de até ~2x para usá-la)
  minRoadRun: 3, // trechos de estrada mais curtos que isso (só atravessar) contam como caminho criado
  minStep: 1, // instruções com menos que isso (m) são juntadas com a vizinha
};

// ---------- grade ----------

const distToSegment = (px, pz, a, b) => {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / len2)) : 0;
  return Math.hypot(px - (a.x + dx * t), pz - (a.z + dz * t));
};

// roads: [{ points: [{x,z}...], width }] — já amostradas na curva que aparece na tela.
export function buildGrid(bounds, kanbans = [], roads = [], cell = ROUTE.cell) {
  // Origem alinhada à célula: rotas passam por coordenadas "redondas".
  const minX = Math.ceil((bounds.minX + ROUTE.wallMargin) / cell) * cell,
    minZ = Math.ceil((bounds.minZ + ROUTE.wallMargin) / cell) * cell;
  const cols = Math.max(1, Math.floor((bounds.maxX - ROUTE.wallMargin - minX) / cell) + 1);
  const rows = Math.max(1, Math.floor((bounds.maxZ - ROUTE.wallMargin - minZ) / cell) + 1);
  const blocked = new Uint8Array(cols * rows);
  const road = new Uint8Array(cols * rows);
  const span = (lo, hi) => [
    [Math.max(0, Math.floor((lo.x - minX) / cell)), Math.min(cols - 1, Math.ceil((hi.x - minX) / cell))],
    [Math.max(0, Math.floor((lo.z - minZ) / cell)), Math.min(rows - 1, Math.ceil((hi.z - minZ) / cell))],
  ];

  // kanbans: estantes (tamanho padrão). Outros obstáculos (estações) trazem halfX/halfZ próprios.
  for (const k of kanbans) {
    const hx = (k.halfX ?? ROUTE.rackHalfX) + ROUTE.clearance,
      hz = (k.halfZ ?? ROUTE.rackHalfZ) + ROUTE.clearance;
    const r = ((k.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(r),
      sin = Math.sin(r);
    const reach = Math.hypot(hx, hz);
    const [[c0, c1], [r0, r1]] = span({ x: k.x - reach, z: k.z - reach }, { x: k.x + reach, z: k.z + reach });
    for (let row = r0; row <= r1; row++)
      for (let col = c0; col <= c1; col++) {
        const dx = minX + col * cell - k.x,
          dz = minZ + row * cell - k.z;
        // Para o espaço local da estante (inverso do rotation.y do Three.js).
        const lx = dx * cos - dz * sin,
          lz = dx * sin + dz * cos;
        if (Math.abs(lx) <= hx && Math.abs(lz) <= hz) blocked[row * cols + col] = 1;
      }
  }

  for (const { points = [], width = 2.4 } of roads) {
    const half = width / 2;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const [[c0, c1], [r0, r1]] = span(
        { x: Math.min(a.x, b.x) - half, z: Math.min(a.z, b.z) - half },
        { x: Math.max(a.x, b.x) + half, z: Math.max(a.z, b.z) + half },
      );
      for (let row = r0; row <= r1; row++)
        for (let col = c0; col <= c1; col++)
          if (distToSegment(minX + col * cell, minZ + row * cell, a, b) <= half) road[row * cols + col] = 1;
    }
  }
  for (let i = 0; i < road.length; i++) if (blocked[i]) road[i] = 0;
  return { cols, rows, minX, minZ, cell, blocked, road, hasRoads: road.some(Boolean) };
}

export const cellOf = (grid, p) => {
  const col = Math.min(grid.cols - 1, Math.max(0, Math.round((p.x - grid.minX) / grid.cell)));
  const row = Math.min(grid.rows - 1, Math.max(0, Math.round((p.z - grid.minZ) / grid.cell)));
  return row * grid.cols + col;
};
export const centerOf = (grid, i) => ({ x: grid.minX + (i % grid.cols) * grid.cell, z: grid.minZ + Math.floor(i / grid.cols) * grid.cell });

// Célula livre mais próxima (se o ponto caiu dentro de uma estante ou fora do chão).
export function nearestFree(grid, p) {
  const start = cellOf(grid, p);
  if (!grid.blocked[start]) return start;
  const seen = new Uint8Array(grid.blocked.length);
  const queue = [start];
  seen[start] = 1;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    if (!grid.blocked[i]) return i;
    const col = i % grid.cols,
      row = (i - col) / grid.cols;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = col + dc,
        r = row + dr;
      if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) continue;
      const n = r * grid.cols + c;
      if (!seen[n]) {
        seen[n] = 1;
        queue.push(n);
      }
    }
  }
  return -1;
}
