import { useState } from "react";
import { Check, Ellipsis } from "lucide-react";
import { useDismiss } from "../common/useDismiss.js";

// Botão ⋯ do celular: o resto das ações da barra do topo. items: [{ icon, label, on?, run }]
export default function MoreMenu({ items }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <div className="log-pop-anchor" ref={ref}>
      <button className={"log-icon-btn" + (open ? " on" : "")} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Mais ações">
        <Ellipsis size={18} />
      </button>
      {open && (
        <div className="log-pop log-menu log-more-menu" role="menu">
          {items.map(({ icon: Icon, label, on, run }) => (
            <button key={label} role="menuitem" className={on ? "on" : ""} onClick={() => (setOpen(false), run())}>
              <Icon size={16} />
              <span>{label}</span>
              {on && <Check size={15} className="log-menu-check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
