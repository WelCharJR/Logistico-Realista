import { Boxes, Drill, LayoutGrid, Package, Wrench } from "lucide-react";

const ICON = { kanban: LayoutGrid, cabinet: Wrench, board: Wrench, brocario: Drill, pescador: Package };

// "Nesta área": kanbans, gaveteiros, quadros, brocários e pescadores dentro do contorno da área.
// Tocar num item seleciona e leva a câmera até ele. items: itemsInArea(layout, area.id).
export default function AreaItems({ items, onPick }) {
  return (
    <section className="log-area-items">
      <span className="log-eyebrow">
        <Boxes size={13} aria-hidden="true" /> Nesta área {items.length > 0 && <b>{items.length}</b>}
      </span>
      {items.length === 0 ? (
        <small className="log-empty">Nenhum item dentro desta área.</small>
      ) : (
        <ul>
          {items.map((it) => {
            const Icon = ICON[it.kind] || Package;
            return (
              <li key={it.id}>
                <button onClick={() => onPick(it.id)} title={`Ir até ${it.label.toLowerCase()} ${it.id}`}>
                  <Icon size={14} aria-hidden="true" />
                  <span>{it.label}</span>
                  <b>{it.name || it.id}</b>
                  <em className="log-code">{it.id}</em>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
