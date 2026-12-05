import { useEffect } from "react";
import { Move, Navigation } from "lucide-react";
import MobileSheet from "../ui/mobile/MobileSheet.jsx";
import RoutePill from "../ui/mobile/RoutePill.jsx";
import MoveBar from "../ui/mobile/MoveBar.jsx";
import { peekFor } from "../domain/mobile/peek.js";

const PILL_INSET = 96; // altura aproximada da etiqueta da rota (a cena centraliza acima dela)
const MOVE_INSET = 170; // altura aproximada da barra do mover

// Camada do celular por cima da cena: a folha com o resumo e os cards (ou o card da rota) e,
// andando, só a etiqueta da rota; movendo um móvel, só a barra do mover.
// route: { walking, destination, steps, walked, onStop, onGo }; move: useTapMove.
export default function MobileHangar({ mobile, move, viewOnly, layout, selected, navCard, route, children }) {
  const peek = peekFor({ layout, selected });
  // começou ou parou de andar: volta a valer a etiqueta (o card só abre quando você toca nela)
  useEffect(() => mobile.setRouteOpen(false), [route.walking]); // eslint-disable-line react-hooks/exhaustive-deps
  const pill = route.walking && route.destination && !mobile.routeOpen;
  const kanban = layout.kanbans.some((k) => k.id === selected);
  const movable = !viewOnly && (kanban || (layout.cabinets || []).some((c) => c.id === selected));
  const moving = !!move.state;
  return (
    <>
      <MobileSheet
        snap={mobile.sheet}
        onSnap={mobile.setSheet}
        hidden={pill || moving}
        onHeight={(px) => mobile.setInset(moving ? MOVE_INSET : pill ? PILL_INSET : px)}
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
            {!navCard && movable && (
              <button className="log-btn ghost" onClick={() => move.start(selected)}>
                <Move size={16} /> Mover
              </button>
            )}
          </div>
        }
      >
        {navCard || children}
      </MobileSheet>
      {moving && <MoveBar state={move.state} name={peekFor({ layout, selected: move.state.id }).title} onRotate={move.rotate} onNudge={move.nudge} onConfirm={move.confirm} onCancel={move.cancel} />}
      {pill && !moving && (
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
