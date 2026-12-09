import { PackagePlus } from "lucide-react";
import { useReplenishCtx } from "./replenishContext.js";

// Botão "Reposição" do topo, com o número de itens abertos (pedidos e recorrentes).
export default function ReplenishButton({ compact = false }) {
  const rep = useReplenishCtx();
  if (!rep?.available) return null;
  const n = rep.openCount;
  return (
    <button
      className={"log-btn ghost log-rep-btn" + (rep.panelOpen ? " on" : "")}
      onClick={rep.togglePanel}
      aria-pressed={rep.panelOpen}
      title="Fila de reposição"
      aria-label={`Reposição${n ? `: ${n} na fila` : ""}`}
    >
      <PackagePlus size={16} /> {!compact && <span>Reposição</span>}
      {n > 0 && (
        <b key={n} className="log-rep-count">
          {n > 99 ? "99+" : n}
        </b>
      )}
    </button>
  );
}
