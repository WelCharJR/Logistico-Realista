import MobileSheet from "../ui/mobile/MobileSheet.jsx";
import { peekFor } from "../domain/mobile/peek.js";

// Camada do celular por cima da cena: a folha com o resumo e os cards (ou a rota, quando aberta).
export default function MobileHangar({ mobile, layout, selected, navCard, children }) {
  const peek = peekFor({ layout, selected });
  return (
    <MobileSheet
      snap={mobile.sheet}
      onSnap={mobile.setSheet}
      onHeight={(px) => mobile.refs.insetFnRef.current(px)}
      peek={
        <div className="log-sheet-peek">
          <b>{navCard ? "Rota" : peek.title}</b>
          <small>{navCard ? "até o kanban mais perto" : peek.subtitle}</small>
        </div>
      }
    >
      {navCard || children}
    </MobileSheet>
  );
}
