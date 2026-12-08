import { useState } from "react";
import { ChevronDown, DoorClosed, DoorOpen, Package, Plus, Wrench } from "lucide-react";
import { useDismiss } from "../common/useDismiss.js";

// Menu "Adicionar" do hangar no PC: gaveteiro, pescador, sala e entrada de pessoas num botão só
// (a barra de cima já não cabia com um ícone para cada).
export default function AddMenu({ onAddCabinet, onAddPescador, onAddRoom }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const items = [
    onAddCabinet && { icon: Wrench, label: "Gaveteiro", hint: "Gaveteiro de ferramentas", run: onAddCabinet },
    onAddPescador && { icon: Package, label: "Pescador", hint: "Armário pescador", run: onAddPescador },
    onAddRoom && { icon: DoorOpen, label: "Sala", hint: "Copa, supervisores, auditório…", run: () => onAddRoom("generica") },
    onAddRoom && { icon: DoorClosed, label: "Entrada", hint: "Porta, catraca e escada", run: () => onAddRoom("entrada") },
  ].filter(Boolean);
  if (!items.length) return null;
  return (
    <div className="log-pop-anchor" ref={ref}>
      <button className={"log-btn ghost" + (open ? " on" : "")} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" title="Adicionar gaveteiro, pescador, sala ou entrada">
        <Plus size={16} /> <span>Adicionar</span> <ChevronDown size={14} className="log-chev" />
      </button>
      {open && (
        <div className="log-pop log-menu" role="menu">
          {items.map(({ icon: Icon, label, hint, run }) => (
            <button
              key={label}
              role="menuitem"
              onClick={() => {
                setOpen(false);
                run();
              }}
            >
              <Icon size={16} />
              <span>
                {label}
                <small>{hint}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
