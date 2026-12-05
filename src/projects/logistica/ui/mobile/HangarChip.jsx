import { useState } from "react";
import { ChevronDown, Check, Moon, Sun } from "lucide-react";
import { useDismiss } from "../common/useDismiss.js";

// Chip do hangar (canto de baixo, celular): mostra onde você está e troca de hangar.
// hangars: [{ id, name }]; onPick(id) entra direto no hangar escolhido.
// theme: { theme, toggle } — o item "Tema" fica no fim da lista (o topo do celular é só busca + Ver|Editar).
export default function HangarChip({ hangars, activeId, onPick, theme = null }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const here = hangars.find((h) => h.id === activeId);
  return (
    <div className="log-m-chip-anchor" ref={ref}>
      {open && (
        <div className="log-m-chip-list" role="menu">
          {hangars.map((h) => (
            <button key={h.id} role="menuitemradio" aria-checked={h.id === activeId} onClick={() => (setOpen(false), h.id !== activeId && onPick(h.id))}>
              <span className="log-code">{h.id}</span>
              <span>{h.name || "Sem nome"}</span>
              {h.id === activeId && <Check size={15} />}
            </button>
          ))}
          {theme && (
            <button className="log-m-chip-theme" role="menuitem" onClick={theme.toggle}>
              {theme.theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              <span>Tema: {theme.theme === "dark" ? "Escuro" : "Claro"}</span>
            </button>
          )}
        </div>
      )}
      <button className="log-m-chip" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Trocar de hangar">
        <span className="log-code">{here?.id}</span>
        <span className="log-m-chip-name">{here?.name || "Sem nome"}</span>
        <ChevronDown size={14} />
      </button>
    </div>
  );
}
