import { toolStatus } from "../../domain/tools/toolStatus.js";

const days = (n) => (n === 0 ? "desde hoje" : "há " + n + (n === 1 ? " dia" : " dias"));

// Selo de uma ferramenta no cartão: { label, tone } (tone: green, amber, red).
export function toolBadge(tool, now = Date.now()) {
  if (tool?.bit) return tool.s === "falta" ? { label: "Faltando", tone: "red" } : tool.s === "quebrada" ? { label: "Quebrada", tone: "amber" } : { label: "No lugar", tone: "green" }; // broca do brocário
  const { out, calibration } = toolStatus(tool, now);
  const expired = calibration?.status === "expired";
  if (out) return { label: `Fora · ${out.who} ${days(out.days)}` + (expired ? " · calibração vencida" : ""), tone: "red" };
  if (expired) return { label: "Calibração vencida", tone: "red" };
  if (calibration?.status === "due") return { label: `Calibrar em ${calibration.left} ${calibration.left === 1 ? "dia" : "dias"}`, tone: "amber" };
  return { label: "No lugar", tone: "green" };
}

// "10 ferramentas · 1 fora · 1 calibrar" (ou "Vazia")
export function drawerSummary(drawer, now = Date.now()) {
  if (!drawer.tools.length) return "Vazia";
  const st = drawer.tools.map((t) => toolStatus(t, now));
  const out = st.filter((s) => s.out).length;
  const cal = st.filter((s) => s.calibration && s.calibration.status !== "ok").length;
  const n = drawer.tools.length;
  return [n + (n === 1 ? " ferramenta" : " ferramentas"), out && out + " fora", cal && cal + " calibrar"].filter(Boolean).join(" · ");
}
