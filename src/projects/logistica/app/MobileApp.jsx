import { useEffect, useRef } from "react";
import { hangarsOf } from "../domain/factory/buildingTypes.js";
import { startHangarId } from "../domain/mobile/device.js";
import MobileHangarScreen from "./MobileHangarScreen.jsx";
import HangarChip from "../ui/mobile/HangarChip.jsx";
import Toast from "../ui/mobile/Toast.jsx";

// App no celular: abre direto no hangar da Estrutura (H-02), sem pátio. Trocar de hangar pelo
// chip ou pela busca (material noutro hangar: entra nele e acha a caixa quando a cena abre).
// pickRef/pickTick: caixa pedida de fora (fila de reposição); o App é quem guarda.
export default function MobileApp({ store, notice, setNotice, cloud, theme, pickRef: outerPick = null, pickTick = 0 }) {
  const ownPick = useRef(null);
  const pickRef = outerPick || ownPick;
  useEffect(() => {
    const id = startHangarId(store.factory);
    if (id) store.openHangar(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const enter = (id) => store.openHangar(id);
  const onOtherHangar = (pick) => {
    pickRef.current = pick;
    enter(pick.buildingId);
  };
  const ready = store.mode === "hangar" && store.activeId;
  return (
    <>
      {ready && <MobileHangarScreen key={store.activeId} store={store} setNotice={setNotice} cloud={cloud} pickRef={pickRef} pickTick={pickTick} onOtherHangar={onOtherHangar} />}
      <div className="log-mobile-overlay">
        <HangarChip hangars={hangarsOf(store.factory)} activeId={store.activeId} onPick={enter} theme={theme} sync={cloud?.sync ?? null} />
        <Toast text={notice} />
      </div>
    </>
  );
}
