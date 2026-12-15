import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useCheckouts } from "./checkoutContext.js";

// Botão "FOD" (topo do PC e folha do hangar no celular): ferramentas fora no hangar aberto;
// o número fica vermelho quando alguma passou de 12 h. Abre a Conferência FOD.
export default function FodButton({ compact = false }) {
  const co = useCheckouts();
  if (!co?.activeId || !co.summary) return null;
  const waiting = co.mode === "wait"; // lista ainda não chegou: nada de "tudo no lugar"
  const { out, overdue } = waiting ? { out: 0, overdue: 0 } : co.summary;
  const Icon = out || waiting ? ShieldAlert : ShieldCheck;
  return (
    <button
      className={"log-btn ghost log-rep-btn log-fod-btn" + (co.panelOpen ? " on" : "")}
      onClick={co.togglePanel}
      aria-pressed={co.panelOpen}
      title="Conferência FOD: ferramentas fora do lugar"
      aria-label={waiting ? "Conferência FOD: carregando as retiradas" : `Conferência FOD${out ? `: ${out} fora${overdue ? `, ${overdue} ${overdue > 1 ? "atrasadas" : "atrasada"}` : ""}` : ": tudo no lugar"}`}
    >
      <Icon size={16} /> {!compact && <span>FOD</span>}
      {out > 0 && <b className={"log-rep-count" + (overdue ? "" : " calm")}>{out > 99 ? "99+" : out}</b>}
    </button>
  );
}
