import { usePartCheck } from "./usePartCheck.js";
import { PartCheckContext } from "../../ui/parts/partCheckContext.js";
import PartViewer from "../../ui/parts/PartViewer.jsx";

// Dá o botão "Conferir peça" a toda a árvore (kanban e pescador, PC e celular) e mostra a janela.
export default function PartCheckRoot({ client, canEdit, signedIn, children }) {
  const check = usePartCheck({ client, canEdit, signedIn });
  return (
    <PartCheckContext.Provider value={check.open}>
      {children}
      {check.state && <PartViewer check={check} />}
    </PartCheckContext.Provider>
  );
}
