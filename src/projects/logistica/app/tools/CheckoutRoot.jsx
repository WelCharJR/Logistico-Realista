import { useState } from "react";
import { useToolCheckouts } from "./useToolCheckouts.js";
import { CheckoutContext } from "../../ui/tools/checkoutContext.js";
import { fodByArea, fodSummary } from "../../domain/tools/checkouts.js";

// Dá as retiradas de ferramentas a toda a árvore (card da ferramenta, Falta no 3D, Conferência FOD).
// activeId/summary: o hangar aberto e quantas ferramentas estão fora nele (botão FOD do topo).
export default function CheckoutRoot({ args, children }) {
  const co = useToolCheckouts(args);
  const [panelOpen, setPanelOpen] = useState(false);
  const { store } = args;
  const activeId = store.mode === "hangar" ? store.activeId : null;
  const summary = activeId ? fodSummary(fodByArea(store.layout, activeId, co.open(activeId, store.layout), co.now)) : null;
  const value = { ...co, activeId, summary, panelOpen: panelOpen && !!activeId, togglePanel: () => setPanelOpen((v) => !v), closePanel: () => setPanelOpen(false) };
  return <CheckoutContext.Provider value={value}>{children}</CheckoutContext.Provider>;
}
