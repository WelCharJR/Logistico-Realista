import { BOARD, CABINET, SHELF_ONLY } from "./cabinet.js";
import { toolSize } from "./toolTypes.js";

const MARGIN = 0.03;
const GAP = 0.02;

// medidas da área: gaveta do gaveteiro, ou o quadro / a prateleira do quadro de ferramentas
// (no quadro, d é a altura e a arrumação começa por cima)
export function areaSize(depth) {
  return BOARD.area[depth] ?? { w: CABINET.inner.w, d: CABINET.inner.d, h: CABINET.drawerHeight[depth] ?? 0 };
}

export function packDrawer(drawer) {
  const { w: innerW, d: innerD, h: maxH } = areaSize(drawer?.depth);
  const maxW = innerW - MARGIN * 2;
  const maxD = innerD - MARGIN * 2;
  const left = -maxW / 2;
  const right = maxW / 2;
  const back = -maxD / 2;
  const front = maxD / 2;
  const spots = [];
  const overflow = [];
  let x = left;
  let z = back;
  let rowDepth = 0;

  for (const tool of drawer?.tools || []) {
    const { w, d, h } = toolSize(tool);
    if (h > maxH || w > maxW || d > maxD) {
      overflow.push(tool?.id);
      continue;
    }
    if (x > left && x + w > right) {
      z += rowDepth + GAP;
      x = left;
      rowDepth = 0;
    }
    if (z + d > front) {
      overflow.push(tool?.id);
      continue;
    }
    spots.push({ toolId: tool?.id, x: x + w / 2, z: z + d / 2, w, d, h });
    x += w + GAP;
    rowDepth = Math.max(rowDepth, d);
  }
  return { spots, overflow };
}

export function canAdd(drawer, tool) {
  if (drawer?.depth === "quadro" && SHELF_ONLY.has(tool?.type)) return { ok: false, reason: "prateleira" };
  if (toolSize(tool).h > areaSize(drawer?.depth).h) return { ok: false, reason: drawer?.depth === "quadro" ? "grossa" : "alta" };
  const id = tool?.id || "__gaveteiro-candidate__";
  const candidate = { ...tool, id };
  const packed = packDrawer({ ...drawer, tools: [...(drawer?.tools || []), candidate] });
  return packed.overflow.includes(id) ? { ok: false, reason: "cheia" } : { ok: true };
}

// Quadro de ferramentas: as fileiras de packDrawer espalhadas pela altura do painel (o mesmo espaço
// entre elas, até BOARD_GAP) e cada fileira centrada na largura; na prateleira fica como na gaveta.
const BOARD_GAP = 0.14;
export function boardSpots(area) {
  const { spots, overflow } = packDrawer(area);
  if (area?.depth !== "quadro" || !spots.length) return { spots, overflow };
  const { w, d } = areaSize("quadro");
  const rows = [];
  for (const s of spots) {
    const top = +(s.z - s.d / 2).toFixed(4);
    const row = rows.find((r) => r.top === top) ?? (rows.push({ top, items: [] }), rows.at(-1));
    row.items.push(s);
  }
  const heights = rows.map((r) => Math.max(...r.items.map((s) => s.d)));
  const gap = Math.min(BOARD_GAP, (d - heights.reduce((a, b) => a + b, 0)) / (rows.length + 1));
  let y = -d / 2 + gap;
  const out = [];
  rows.forEach((r, i) => {
    const width = r.items.reduce((a, s) => a + s.w, 0) + GAP * (r.items.length - 1);
    let x = -Math.min(width, w) / 2;
    for (const s of r.items) {
      out.push({ ...s, x: x + s.w / 2, z: y + s.d / 2 });
      x += s.w + GAP;
    }
    y += heights[i] + gap;
  });
  return { spots: out, overflow };
}
