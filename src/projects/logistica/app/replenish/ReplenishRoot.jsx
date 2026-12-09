import { useState } from "react";
import { useReplenish } from "./useReplenish.js";
import { ReplenishContext } from "../../ui/replenish/replenishContext.js";
import ReplenishPanel from "../../ui/replenish/ReplenishPanel.jsx";

// Dá a fila de reposição a toda a árvore (botões nas caixas, contador no topo) e mostra o painel.
// activeId: o hangar aberto na tela (null no pátio). onGoTo(item): abre o hangar/kanban do item.
export default function ReplenishRoot({ args, activeId, onGoTo, children }) {
  const rep = useReplenish(args);
  const [panel, setPanel] = useState(false);
  // carrinho no 3D: { mode: "route" | "replay", buildingId, at } (null = só a volta ao vivo)
  const [cartView, setCartView] = useState(null);
  const showCart = (mode) => setCartView(mode ? { mode, buildingId: activeId, at: Date.now() } : null);
  const value = { ...rep, activeId, panelOpen: panel, togglePanel: () => setPanel((v) => !v), cartView: cartView?.buildingId === activeId ? cartView : null, showCart };
  return (
    <ReplenishContext.Provider value={value}>
      {children}
      {panel && rep.available && (
        <ReplenishPanel
          key={activeId || "site"}
          rep={value}
          onClose={() => setPanel(false)}
          onGoTo={onGoTo && ((item) => (setPanel(false), onGoTo(item)))}
        />
      )}
    </ReplenishContext.Provider>
  );
}
