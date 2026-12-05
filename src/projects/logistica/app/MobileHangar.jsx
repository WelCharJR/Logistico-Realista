import { useEffect } from "react";
import { Navigation } from "lucide-react";
import MobileSheet from "../ui/mobile/MobileSheet.jsx";
import RoutePill from "../ui/mobile/RoutePill.jsx";
import { peekFor } from "../domain/mobile/peek.js";

const PILL_INSET = 96; // altura aproximada da etiqueta da rota (a cena centraliza acima dela)

// Camada do celular por cima da cena: a folha com o resumo e os cards (ou o card da rota) e,
// andando, só a etiqueta da rota. route: { walking, destination, steps, walked, onStop, onGo }.
export default function MobileHangar({ mobile, layout, selected, navCard, route, children }) {
  const peek = peekFor({ layout, selected });
  // começou ou parou de andar: volta a valer a etiqueta (o card só abre quando você toca nela)
  useEffect(() => mobile.setRouteOpen(false), [route.walking]); // eslint-disable-line react-hooks/exhaustive-deps
  const pill = route.walking && route.destination && !mobile.routeOpen;
  const kanban = layout.kanbans.some((k) => k.id === selected);
  return (
    <>
      <MobileSheet
        snap={mobile.sheet}
        onSnap={mobile.setSheet}
        hidden={pill}
        onHeight={(px) => mobile.refs.insetFnRef.current(pill ? PILL_INSET : px)}
        peek={
          <div className="log-sheet-peek">
            <div>
              <b>{navCard ? "Rota" : peek.title}</b>
              <small>{navCard ? (route.destination ? "até " + route.destination.id : "procurando o kanban mais perto") : peek.subtitle}</small>
            </div>
            {!navCard && kanban && (
              <button className="log-btn ghost" onClick={route.onGo}>
                <Navigation size={16} /> Ir até
              </button>
            )}
          </div>
        }
      >
        {navCard || children}
      </MobileSheet>
      {pill && (
        <RoutePill
          destination={route.destination}
          steps={route.steps}
          walked={route.walked}
          onOpen={() => (mobile.setRouteOpen(true), mobile.setSheet("mid"))}
          onStop={route.onStop}
        />
      )}
    </>
  );
}
