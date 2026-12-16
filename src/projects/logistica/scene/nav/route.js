// Rotas a pé dentro do hangar ("GPS" da demonstração). Sem Three.js, para testar no Node.
//
//   const grid = buildGrid(bounds, kanbans, roads)    // chão em células; estantes bloqueadas; estradas marcadas
//   const ranked = rankKanbans(grid, me, kanbans)     // todos os kanbans, do mais perto ao mais longe
//   ranked[0] -> { id, length, roadLength, points, segments: [{ onRoad, points, length }] }
//   routeSteps(route)                                  // instruções: siga / vire / pegue a estrada / saia / chegou
//   pointAlong(points, distance)                       // posição e direção para animar a caminhada
//
// Estradas: andar sobre elas "custa" roadFactor do normal. A rota faz um desvio curto para pegar uma
// estrada perto; se a estrada está longe (ou não existe), ela cria o próprio caminho por fora.

import { ROUTE, buildGrid, centerOf, nearestFree } from "./routeGrid.js";

// constantes e a grade (chão em células) ficam em routeGrid.js
export { ROUTE, buildGrid, nearestFree };

// ---------- custos a partir de um ponto (Dijkstra, 8 direções, sem cortar quina) ----------

// goals: células que interessam; quando todas saem do heap (custo final), para — o resto do mapa
// não precisa ser varrido. Heap em arrays tipados (sem criar um par por passo: era o gargalo).
function distanceField(grid, startIndex, goals = null) {
  const n = grid.blocked.length;
  // Float64: com Float32 o arredondamento faz o Dijkstra pular ou repetir células.
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  let hk = new Float64Array(1024), hi = new Int32Array(1024), size = 0; // heap binário: custo, índice
  const swap = (x, y) => {
    const k = hk[x]; hk[x] = hk[y]; hk[y] = k;
    const i = hi[x]; hi[x] = hi[y]; hi[y] = i;
  };
  const push = (d, i) => {
    if (size === hk.length) {
      const k2 = new Float64Array(size * 2), i2 = new Int32Array(size * 2);
      k2.set(hk); i2.set(hi); hk = k2; hi = i2;
    }
    hk[size] = d; hi[size] = i;
    let k = size++;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (hk[p] <= hk[k]) break;
      swap(p, k);
      k = p;
    }
  };
  let popD = 0;
  const pop = () => {
    popD = hk[0];
    const top = hi[0];
    size--;
    if (size) {
      hk[0] = hk[size]; hi[0] = hi[size];
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1;
        let m = k;
        if (l < size && hk[l] < hk[m]) m = l;
        if (r < size && hk[r] < hk[m]) m = r;
        if (m === k) break;
        swap(m, k);
        k = m;
      }
    }
    return top;
  };
  let pending = goals ? new Set(goals) : null;
  dist[startIndex] = 0;
  push(0, startIndex);
  const { cols, rows, blocked, road, cell } = grid;
  const weight = (i) => (road[i] ? ROUTE.roadFactor : 1);
  while (size) {
    const i = pop();
    const d = popD;
    if (d > dist[i]) continue;
    if (pending) {
      pending.delete(i);
      if (!pending.size) break; // todas as células pedidas já têm o custo final
    }
    const col = i % cols,
      row = (i - col) / cols;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const c = col + dc,
          r = row + dr;
        if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
        const j = r * cols + c;
        if (blocked[j]) continue;
        if (dr && dc && (blocked[row * cols + c] || blocked[r * cols + col])) continue; // não corta quina
        const step = (dr && dc ? Math.SQRT2 : 1) * cell * ((weight(i) + weight(j)) / 2);
        const nd = d + step;
        if (nd < dist[j]) {
          dist[j] = nd;
          prev[j] = i;
          push(nd, j);
        }
      }
  }
  return { dist, prev };
}

// ---------- suavização: liga pontos que se enxergam (linhas retas em vez de "escadinha") ----------

// onRoad: o atalho também precisa ficar dentro da estrada (senão "corta" a curva por fora).
function clearLine(grid, a, b, onRoad = false) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (grid.cell * 0.35));
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    const col = (a.x + (b.x - a.x) * t - grid.minX) / grid.cell,
      row = (a.z + (b.z - a.z) * t - grid.minZ) / grid.cell;
    if (onRoad) {
      const c = Math.round(col),
        r = Math.round(row);
      if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows || !grid.road[r * grid.cols + c]) return false;
    }
    // checa a célula e as vizinhas para manter a folga em diagonais
    for (const c of [Math.floor(col), Math.ceil(col)])
      for (const r of [Math.floor(row), Math.ceil(row)]) {
        if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) return false;
        if (grid.blocked[r * grid.cols + c]) return false;
      }
  }
  return true;
}

export function smooth(grid, points, onRoad = false) {
  if (points.length <= 2) return points.slice();
  const out = [points[0]];
  let anchor = 0;
  while (anchor < points.length - 1) {
    let next = anchor + 1;
    for (let k = points.length - 1; k > anchor + 1; k--)
      if (clearLine(grid, points[anchor], points[k], onRoad)) {
        next = k;
        break;
      }
    out.push(points[next]);
    anchor = next;
  }
  return out;
}

export const routeLength = (points) => points.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z) : 0), 0);

// Divide o caminho (células) em trechos "na estrada" / "caminho criado" e suaviza cada um.
function splitRuns(grid, cells, from) {
  const runs = [];
  cells.forEach((i, n) => {
    const onRoad = !!grid.road[i];
    const point = n === 0 ? { x: from.x, z: from.z } : centerOf(grid, i);
    const last = runs[runs.length - 1];
    if (last && last.onRoad === onRoad) last.points.push(point);
    // o trecho novo começa onde o anterior terminou (sem buraco na linha)
    else runs.push({ onRoad, points: last ? [last.points[last.points.length - 1], point] : [point] });
  });
  // Atravessar uma estrada (trecho curto) não é "pegar a estrada": junta com os vizinhos.
  const merged = [];
  for (const run of runs) {
    const onRoad = run.onRoad && routeLength(run.points) >= ROUTE.minRoadRun;
    const prev = merged[merged.length - 1];
    if (prev && prev.onRoad === onRoad) prev.points.push(...run.points.slice(1));
    else merged.push({ onRoad, points: run.points.slice() });
  }
  const segments = merged
    .map((run) => {
      const pts = run.points.length === 1 ? [run.points[0], run.points[0]] : run.points;
      const points = smooth(grid, pts, run.onRoad);
      return { onRoad: run.onRoad, points, length: routeLength(points) };
    })
    .filter((run) => run.length > 0.01);
  return segments.length ? segments : [{ onRoad: false, points: [{ x: from.x, z: from.z }, centerOf(grid, cells[cells.length - 1])], length: 0 }];
}

// Pontos onde a pessoa para: à frente das duas faces da estante (frente e verso têm caixas).
export function accessPoints(k) {
  if (k.access) return k.access.map((p) => ({ ...p, face: "side" })); // destino com pontos próprios (estações)
  const r = ((k.rotation || 0) * Math.PI) / 180;
  const nx = Math.sin(r),
    nz = Math.cos(r); // +z local da estante no mundo
  const d = ROUTE.rackHalfZ + ROUTE.approach;
  return [
    { x: k.x + nx * d, z: k.z + nz * d, face: "front" },
    { x: k.x - nx * d, z: k.z - nz * d, face: "back" },
  ];
}

// Todos os kanbans ordenados pela distância a pé a partir de `from`.
// Kanbans sem caminho possível (cercados) ficam de fora.
export function rankKanbans(grid, from, kanbans) {
  const start = nearestFree(grid, from);
  if (start < 0) return [];
  const faces = kanbans.map((k) => accessPoints(k).map((a) => ({ a, goal: nearestFree(grid, a) })));
  const { dist, prev } = distanceField(grid, start, faces.flat().map((x) => x.goal).filter((g) => g >= 0));
  const ranked = [];
  for (const [ki, k] of kanbans.entries()) {
    let best = null;
    for (const { a: access, goal } of faces[ki]) {
      if (goal < 0 || !Number.isFinite(dist[goal])) continue;
      if (!best || dist[goal] < best.cost) best = { cost: dist[goal], goal, face: access.face };
    }
    if (!best) continue;
    const cells = [];
    for (let i = best.goal; i !== -1; i = prev[i]) cells.push(i);
    cells.reverse();
    if (cells.length === 1) cells.push(cells[0]);
    const segments = splitRuns(grid, cells, from);
    const points = segments.flatMap((s, i) => (i ? s.points.slice(1) : s.points));
    ranked.push({
      id: k.id,
      face: best.face,
      points,
      segments,
      length: routeLength(points),
      roadLength: segments.filter((s) => s.onRoad).reduce((sum, s) => sum + s.length, 0),
    });
  }
  // "Mais perto" = menor distância a pé de verdade (o custo da estrada só escolhe o trajeto).
  return ranked.sort((a, b) => a.length - b.length);
}

// instruções (vire, siga…) e a caminhada animada ficam em routeSteps.js
export { pointAlong, routeSteps, walkSeconds } from "./routeSteps.js";
