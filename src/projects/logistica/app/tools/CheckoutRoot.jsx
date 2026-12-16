import { useEffect, useMemo, useState } from "react";
import { useToolCheckouts } from "./useToolCheckouts.js";
import { useShiftClosings } from "./useShiftClosings.js";
import { CheckoutContext } from "../../ui/tools/checkoutContext.js";
import { useReplenishCtx } from "../../ui/replenish/replenishContext.js";
import { fodByArea, fodSummary } from "../../domain/tools/checkouts.js";

// Dá as retiradas de ferramentas a toda a árvore (card da ferramenta, Falta no 3D, Conferência FOD).
// activeId/summary: o hangar aberto e quantas ferramentas estão fora nele (botão FOD do topo).
// A Conferência e a fila de Reposição ocupam o mesmo canto: abrir uma fecha a outra.
export default function CheckoutRoot({ args, children }) {
  const co = useToolCheckouts(args);
  const rep = useReplenishCtx();
  const [panelOpen, setPanelOpen] = useState(false);
  const { store } = args;
  const activeId = store.mode === "hangar" ? store.activeId : null;
  const open = activeId ? co.open(activeId, store.layout) : null;
  const summary = useMemo(() => (open ? fodSummary(fodByArea(store.layout, activeId, open, co.now)) : null), [open, store.layout, activeId, co.now]);
  const hangarName = (store.factory?.buildings || []).find((b) => b.id === activeId)?.name || "";
  const closings = useShiftClosings({ ...args, activeId: co.mode === "cloud" ? activeId : null }); // fechamento de turno (só na nuvem)
  useEffect(() => {
    if (rep?.panelOpen) setPanelOpen(false);
  }, [rep?.panelOpen]);
  const togglePanel = () => {
    if (!panelOpen && rep?.panelOpen) rep.togglePanel();
    setPanelOpen((v) => !v);
  };
  const value = { ...co, activeId, hangarName, summary, closings, panelOpen: panelOpen && !!activeId, togglePanel, closePanel: () => setPanelOpen(false) };
  return <CheckoutContext.Provider value={value}>{children}</CheckoutContext.Provider>;
}
