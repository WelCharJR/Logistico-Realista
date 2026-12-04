import { CABINET } from "./cabinet.js";
import { toolSize } from "./toolTypes.js";

const MARGIN = 0.03;
const GAP = 0.02;

export function packDrawer(drawer) {
  const { w: innerW, d: innerD } = CABINET.inner;
  const maxW = innerW - MARGIN * 2;
  const maxD = innerD - MARGIN * 2;
  const maxH = CABINET.drawerHeight[drawer?.depth] ?? 0;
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
  const maxH = CABINET.drawerHeight[drawer?.depth] ?? 0;
  if (toolSize(tool).h > maxH) return { ok: false, reason: "alta" };
  const id = tool?.id || "__gaveteiro-candidate__";
  const candidate = { ...tool, id };
  const packed = packDrawer({ ...drawer, tools: [...(drawer?.tools || []), candidate] });
  return packed.overflow.includes(id) ? { ok: false, reason: "cheia" } : { ok: true };
}
