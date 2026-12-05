import { useEffect, useRef, useState } from "react";
import MobileSheet from "../ui/mobile/MobileSheet.jsx";
import RoutePill from "../ui/mobile/RoutePill.jsx";
import NavCard from "../ui/hangar/NavCard.jsx";

const PILL_INSET = 96; // altura aproximada da etiqueta (a cena centraliza acima dela)

// "Ir até" no celular: abre a rota já andando; enquanto anda, só a etiqueta embaixo (tocar abre
// os passos na folha; ✕ para). nav: useHangarNav; goal: { id, kind } pedido pela bolha (ou null).
export function useMobileRoute(nav) {
  const [goal, setGoal] = useState(null);
  const [open, setOpen] = useState(false); // passos abertos na folha
  const go = (id, kind) => {
    setOpen(false);
    setGoal({ id, kind });
    nav.openNav(kind === "area" ? id : undefined);
  };
  // achou a rota (o "GPS" leva um instante): escolhe o destino pedido e já começa a andar
  useEffect(() => {
    if (!goal || !nav.navOpen || nav.locating) return;
    if (goal.kind !== "area" && nav.destination?.id !== goal.id && nav.ranked.some((r) => r.id === goal.id)) return nav.setDestId(goal.id);
    if (nav.destination && !nav.walk) nav.startWalk();
    setGoal(null);
  }, [goal, nav.navOpen, nav.locating, nav.destination?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const stop = () => {
    setGoal(null);
    setOpen(false);
    nav.setWalk(null);
    nav.closeNav();
  };
  return { go, stop, open, setOpen, active: nav.navOpen };
}

// Etiqueta (andando) ou os passos na folha (tocou na etiqueta / rota aberta sem andar).
export default function MobileRoute({ nav, route, layout, setInset }) {
  const walking = !!nav.walk && !!nav.destination;
  const insetRef = useRef(setInset);
  insetRef.current = setInset;
  useEffect(() => {
    if (walking && !route.open) insetRef.current(PILL_INSET);
  }, [walking, route.open]);
  useEffect(() => () => insetRef.current(0), []);
  if (walking && !route.open) return <RoutePill destination={nav.destination} steps={nav.steps} walked={nav.walked} onOpen={() => route.setOpen(true)} onStop={route.stop} />;
  return (
    <MobileSheet
      snap="mid"
      onSnap={(s) => s === "closed" && (walking ? route.setOpen(false) : route.stop())}
      onHeight={setInset}
      peek={
        <div className="log-sheet-peek">
          <div>
            <b>Rota</b>
            <small>{nav.destination ? "até " + nav.destination.id : "procurando o caminho…"}</small>
          </div>
        </div>
      }
    >
      <NavCard
        locating={nav.locating}
        me={nav.me}
        picking={nav.picking}
        ranked={nav.ranked}
        destination={nav.destination}
        steps={nav.steps}
        walking={!!nav.walk}
        walked={nav.walked}
        searchTerm={nav.navTerm}
        hasRoads={nav.grid.hasRoads}
        stockOf={(id) => nav.stockByKanban.get(id)}
        skipped={nav.skipped}
        kanbanName={(id) => (layout.kanbans.find((k) => k.id === id) || layout.areas.find((a) => a.id === id))?.name || ""}
        title={nav.targetArea ? "Rota até a estação" : null}
        onPickPosition={() => nav.setPicking((p) => !p)}
        onChooseDestination={(id) => nav.setDestId(id)}
        onStart={nav.startWalk}
        onStop={() => nav.setWalk(null)}
        onClose={route.stop}
      />
    </MobileSheet>
  );
}
