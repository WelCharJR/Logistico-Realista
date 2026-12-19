import { toolStatus } from "../../domain/tools/toolStatus.js";

const days = (n) => (n === 0 ? "desde hoje" : "há " + n + (n === 1 ? " dia" : " dias"));

// Selo de uma ferramenta no cartão: { label, tone } (tone: green, amber, red).
// inBox: está na caixa de ferramentas da pessoa, separada, mas ainda sem registro.
export function toolBadge(tool, now = Date.now(), inBox = false) {
  if (tool?.bit) return tool.s === "falta" ? { label: "Faltando", tone: "red" } : tool.s === "quebrada" ? { label: "Quebrada", tone: "amber" } : { label: "No lugar", tone: "green" }; // broca do brocário
  const { out, calibration } = toolStatus(tool, now);
  const expired = calibration?.status === "expired";
  if (out) return { label: `Fora · ${out.who} ${days(out.days)}` + (expired ? " · calibração vencida" : ""), tone: "red" };
  if (inBox) return { label: "Na caixa · falta levar", tone: "amber" };
  if (expired) return { label: "Calibração vencida", tone: "red" };
  if (calibration?.status === "due") return { label: `Calibrar em ${calibration.left} ${calibration.left === 1 ? "dia" : "dias"}`, tone: "amber" };
  return { label: "No lugar", tone: "green" };
}

// "10 ferramentas · 1 na caixa · 1 fora · 1 calibrar" (ou "Vazia"); inBox(tool): separada na caixa
export function drawerSummary(drawer, now = Date.now(), inBox = () => false) {
  if (!drawer.tools.length) return "Vazia";
  const st = drawer.tools.map((t) => toolStatus(t, now));
  const out = st.filter((s) => s.out).length;
  const cal = st.filter((s) => s.calibration && s.calibration.status !== "ok").length;
  const n = drawer.tools.length;
  const apart = drawer.tools.filter(inBox).length;
  return [n + (n === 1 ? " ferramenta" : " ferramentas"), apart && apart + " na caixa", out && out + " fora", cal && cal + " calibrar"].filter(Boolean).join(" · ");
}
