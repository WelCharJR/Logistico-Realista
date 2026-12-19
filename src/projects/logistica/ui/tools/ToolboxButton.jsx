import { Wrench } from "lucide-react";
import { toolboxNote } from "./toolboxNote.js";

// Botão "Abrir caixa" / "Fechar caixa" (cartão do gaveteiro e folha do hangar no celular).
// Número âmbar = separadas ainda não registradas; número neutro = ferramentas que estão com você.
export default function ToolboxButton({ toolbox, compact = false, startView = "aberta" }) {
  if (!toolbox?.available) return null;
  const { isOpen, alert, n, label, note } = toolboxNote(toolbox);
  const title = `${label} de ferramentas${note ? `: ${note}` : ""}`;
  return (
    <button className={"log-btn ghost log-rep-btn log-toolbox-btn" + (isOpen ? " on" : "")} onClick={() => (isOpen ? toolbox.close() : toolbox.open(startView))} aria-expanded={isOpen} title={title} aria-label={title}>
      <Wrench size={16} /> {!compact && <span>{label}</span>}
      {n > 0 && <b className={"log-rep-count" + (alert ? " warn" : " mine")}>{n > 99 ? "99+" : n}</b>}
    </button>
  );
}
