import { Wrench } from "lucide-react";

// Botão "Caixa" (topo do PC e folha do hangar no celular): abre e fecha a caixa de ferramentas.
// Número âmbar = separadas ainda não registradas; número azul = ferramentas que estão com você.
export default function ToolboxButton({ toolbox, compact = false, startView = "aberta" }) {
  if (!toolbox?.available) return null;
  const { drafts, mine } = toolbox.summary;
  const isOpen = toolbox.view !== "fechada";
  const alert = drafts > 0 && !isOpen;
  const n = alert ? drafts : mine > 0 ? mine : 0;
  const note = !n ? "" : alert ? `${n} ainda ${n === 1 ? "não registrada" : "não registradas"}` : `${n} com você`;
  return (
    <button
      className={"log-btn ghost log-rep-btn log-toolbox-btn" + (isOpen ? " on" : "")}
      onClick={() => (isOpen ? toolbox.close() : toolbox.open(startView))}
      aria-pressed={isOpen}
      title={note ? `Caixa de ferramentas: ${note}` : "Caixa de ferramentas"}
      aria-label={note ? `Caixa de ferramentas: ${note}` : "Caixa de ferramentas"}
    >
      <Wrench size={16} /> {!compact && <span>Caixa</span>}
      {n > 0 && <b className={"log-rep-count" + (alert ? " warn" : " mine")}>{n > 99 ? "99+" : n}</b>}
    </button>
  );
}
