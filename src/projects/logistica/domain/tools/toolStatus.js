// Estado de uma ferramenta: fora do lugar (com quem, há quantos dias) e calibração
// (mesma regra dos gabaritos: vence logo a 15 dias, depois vencida).

import { jigState } from "../stations/stationStatus.js";
import { TOOL_TYPES } from "./toolTypes.js";

const DAY = 864e5;

export function toolStatus(tool, now = Date.now()) {
  const since = tool?.out ? Date.parse(tool.out.since) : NaN;
  const out = tool?.out ? { who: tool.out.who, days: Number.isFinite(since) ? Math.max(0, Math.floor((now - since) / DAY)) : 0 } : null;
  let calibration = null;
  if (tool?.calibratedAt) {
    const intervalDays = tool.calibrationDays ?? TOOL_TYPES[tool.type]?.calibrationDays;
    const { status, left, interval } = jigState({ checkedAt: tool.calibratedAt, intervalDays }, now);
    calibration = { status, left, interval };
  }
  return { out, calibration, problem: Boolean(out) || calibration?.status === "expired" };
}
