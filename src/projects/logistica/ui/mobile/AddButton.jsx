import { useState } from "react";
import { Boxes, DoorClosed, DoorOpen, Drill, Package, Plus, Presentation, Route, Square, Wrench } from "lucide-react";
import { useDismiss } from "../common/useDismiss.js";

const ITEMS = [
  ["kanban", Boxes, "Kanban"],
  ["cabinet", Wrench, "Gaveteiro"],
  ["board", Presentation, "Quadro"],
  ["brocario", Drill, "Brocário"],
  ["pescador", Package, "Pescador"],
  ["room", DoorOpen, "Sala"],
  ["entrance", DoorClosed, "Entrada"],
  ["area", Square, "Área"],
  ["path", Route, "Caminho"],
];

// Botão "+" do celular (só em Editar): criar kanban, gaveteiro, pescador, sala, entrada, área ou caminho.
export default function AddButton({ onAdd }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <div className="log-m-add" ref={ref}>
      {open && (
        <div className="log-m-add-menu" role="menu">
          {ITEMS.map(([key, Icon, label]) => (
            <button key={key} role="menuitem" onClick={() => (setOpen(false), onAdd(key))}>
              <Icon size={18} /> {label}
            </button>
          ))}
        </div>
      )}
      <button className="log-m-add-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Criar">
        <Plus size={24} />
      </button>
    </div>
  );
}
