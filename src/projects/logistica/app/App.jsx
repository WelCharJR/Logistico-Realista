/* global __DEV_EMAIL__ */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import "../styles/index.css";
import { devDataset } from "../dev/worstCase.js";
import DevDataToggle from "../dev/DevDataToggle.jsx";
import { useLayoutStore } from "./useLayoutStore.js";
import { useHangarTransition } from "./useHangarTransition.js";
import { gaviaoPeixotoFactory } from "../domain/demo/gaviaoPeixoto.js";
import { getClient } from "./cloud/supabaseApi.js";
import { useAuth } from "./cloud/useAuth.js";
import { editState, canEdit, cloudOpen, isAdmin } from "./cloud/editState.js";
import { createAccountsApi } from "./cloud/accountsApi.js";
import { createStatsApi } from "./stats/statsApi.js";
import { usePendingCount } from "./cloud/usePendingCount.js";
import { devToolsAllowed } from "./cloud/devAccess.js";
import AccountButton from "../ui/shell/AccountButton.jsx";
import EntryScreen from "../ui/account/EntryScreen.jsx";
import WaitingScreen from "../ui/account/WaitingScreen.jsx";
import { useCloudFactory } from "./cloud/useCloudFactory.js";
import { usePwa } from "./pwa/usePwa.js";
import UpdateBanner from "../ui/common/UpdateBanner.jsx";
import ChunkError from "../ui/common/ChunkError.jsx";
import { isMobileDevice } from "../domain/mobile/device.js";
import { useTheme } from "./useTheme.js";
import PartCheckRoot from "./parts/PartCheckRoot.jsx";
import ReplenishRoot from "./replenish/ReplenishRoot.jsx";
import CheckoutRoot from "./tools/CheckoutRoot.jsx";
import { pickOf } from "../domain/replenish/queue.js";
import { toast } from "sonner";
import Notices from "../ui/common/Notices.jsx";
import DialogHost from "../ui/common/DialogHost.jsx";
import { askConfirm } from "../ui/common/dialogs.js";

// celular e PC baixam só a própria tela (pedaços separados no build)
import BootLoading from "./BootLoading.jsx";
import { trackLoad } from "../scene/core/loadTracker.js";

// o código das telas também conta para a tela de carregamento da abertura
const MobileApp = lazy(() => trackLoad(import("./MobileApp.jsx")));
const PcScreens = lazy(() => trackLoad(import("./PcScreens.jsx")));

// Raiz do app: fábrica salva (useLayoutStore), mensagem da barra de cima e a tela do modo atual
// (pátio ou hangar), com o voo entre elas (useHangarTransition). O último hangar visitado fica
// montado e escondido enquanto o pátio está na tela; outro hangar é outra tela (key).
export default function Logistica() {
  // ?data=worst|empty|one|many|factory|factory-many|planta|demo… (só em desenvolvimento): dados de teste no lugar do layout salvo
  const [devData] = useState(devDataset);
  const theme = useTheme(); // claro/escuro (o index.html já aplicou antes da primeira pintura)
  // avisos (Sonner): o mesmo id troca o aviso que está na tela em vez de empilhar
  const setNotice = useCallback((text) => text && toast(String(text), { id: "aviso" }), []);
  const pwa = usePwa(); // app instalável: aviso de versão nova (só recarrega quando a pessoa toca)
  const update = pwa.updateReady ? (
    <UpdateBanner onUpdate={pwa.applyUpdate} />
  ) : null;
  // nuvem (Supabase): só com .env.local configurado; sem ela, tudo como sempre (só o navegador)
  const client = getClient();
  const auth = useAuth(client);
  const editing = editState({
    configured: Boolean(client),
    session: auth.session,
    profile: auth.profile,
  });
  const onCloud = Boolean(client) && !devData;
  const [accounts] = useState(() => client && createAccountsApi(client)); // painel Contas (administrador)
  const [stats] = useState(() => client && createStatsApi(client)); // Indicadores
  const pendingCount = usePendingCount(accounts, onCloud && isAdmin(editing));
  const store = useLayoutStore({
    devData,
    setNotice,
    readOnly: onCloud && !canEdit(editing),
  });
  const { status, loaded, pending, conflict, flush, markLeaving } = useCloudFactory({
    client,
    store,
    devData,
    setNotice,
    state: editing,
    ready: auth.ready,
  });
  // sair da conta: envia o que falta antes (depois o banco recusa); o que não subir é descartado
  const signOut = async () => {
    const left = await flush();
    if (
      left > 0 &&
      !(await askConfirm({ title: "Sair mesmo assim?", body: `${left} mudança(s) ainda não foram enviadas (sem conexão?). Sair descarta.`, confirm: "Sair", danger: true }))
    )
      return;
    markLeaving();
    return auth.signOut();
  };
  // trocar a fábrica inteira (backup, planta padrão) com a nuvem muda a de todos: confirma antes
  const confirmShared = async () =>
    !onCloud || askConfirm({ title: "Substituir a fábrica de todos?", body: "Isto troca a fábrica de todos que usam o app.", confirm: "Substituir", danger: true });
  const cloud = onCloud
    ? {
        status,
        loaded,
        sync: { status, pending, conflict },
        readOnly: !canEdit(editing),
        account: <AccountButton auth={{ ...auth, signOut }} state={editing} accounts={accounts} pending={pendingCount} stats={cloudOpen(editing) ? stats : null} />,
        confirmShared,
      }
    : null;
  // ferramentas de desenvolvedor (dados de teste): com a nuvem, só para o dono (VITE_DEV_EMAIL)
  const devAllowed = devToolsAllowed({
    dev: import.meta.env.DEV,
    cloud: Boolean(client),
    email: auth.email,
    owner: typeof __DEV_EMAIL__ === "string" ? __DEV_EMAIL__ : "", // vem do vite.config só no dev: o e-mail não entra no site publicado
  });
  const devToggle = devAllowed ? (
    <DevDataToggle current={devData?.key || null} />
  ) : null;
  useEffect(() => {
    if (devData && client && auth.ready && !devAllowed)
      location.replace(location.pathname); // ?data=… só para o dono
  }, [auth.ready, devAllowed]); // eslint-disable-line react-hooks/exhaustive-deps
  const siteViewRef = useRef(null); // câmera do pátio entre as idas ao hangar
  const enteredRef = useRef(false); // já esteve num hangar: o pátio volta com ele selecionado
  if (store.mode === "hangar") enteredRef.current = true;
  const transition = useHangarTransition({ store, siteViewRef });
  const { phase, hangarId, refs } = transition;
  // Resultado da busca (ou caixa da gaveta) noutro hangar: entra nele (com o voo) e, quando ele
  // abre, o HangarScreen acha a caixa ({ buildingId, kanbanId, slotId }).
  const pickRef = useRef(null);
  const [pickTick, setPickTick] = useState(0); // caixa pedida neste mesmo hangar (fila de reposição)
  const goToBox = (pick) => {
    pickRef.current = pick;
    if (phase === "hangar" && pick.buildingId === store.activeId) return setPickTick((n) => n + 1);
    if (!transition.visit(pick.buildingId)) pickRef.current = null; // não entrou: o pedido não fica para depois
  };
  // "Restaurar planta padrão" (menu Fábrica do pátio): o hangar guardado sai e a fábrica inteira
  // vira a planta, com os históricos zerados (como restaurar um backup).
  const restoreDefault = async () => {
    if (!(await confirmShared())) return false;
    transition.forget();
    store.replaceFactory(gaviaoPeixotoFactory());
    return true;
  };
  // celular: tela própria (MobileApp), decidida na abertura; ?celular=1 / ?celular=0 força
  const [mobile] = useState(() =>
    isMobileDevice({
      coarseNarrow:
        typeof matchMedia === "function" &&
        matchMedia("(max-width: 820px) and (pointer: coarse)").matches,
      search: location.search,
    }),
  );
  const onSite = phase === "site" || phase === "entering";
  const flying = phase === "entering" || phase === "leaving";
  const partClient = onCloud ? client : null;
  const partEditor = onCloud && canEdit(editing);
  // fila de reposição: pedidos de todos que entraram; sem nuvem, guardada neste navegador
  const replenish = { client, state: editing, uid: auth.session?.user?.id, onCloud, store, setNotice };
  const repActive = store.mode === "hangar" ? store.activeId : null;
  const goToMobile = (pick) => {
    pickRef.current = pick;
    if (pick.buildingId === store.activeId) setPickTick((n) => n + 1);
    else store.openHangar(pick.buildingId);
  };
  const bootWhere = store.mode === "hangar" ? "o " + store.activeId : "a fábrica";
  // nuvem ligada: ninguém vê a fábrica sem uma conta aprovada (PC e celular)
  if (onCloud && !auth.ready) return null;
  if (onCloud && editing === "viewer") return <EntryScreen auth={auth} />;
  if (onCloud && !cloudOpen(editing)) return <WaitingScreen auth={{ ...auth, signOut }} state={editing} />;
  if (mobile)
    return (
      <PartCheckRoot
        client={partClient}
        canEdit={partEditor}
        signedIn={cloudOpen(editing)}
      >
        <ReplenishRoot args={replenish} activeId={repActive} onGoTo={(item) => goToMobile(pickOf(item))}>
          <CheckoutRoot args={replenish}>
          <ChunkError>
            <Suspense fallback={null}>
              <MobileApp
                store={store}
                setNotice={setNotice}
                cloud={cloud}
                theme={theme}
                pickRef={pickRef}
                pickTick={pickTick}
              />
            </Suspense>
          </ChunkError>
          </CheckoutRoot>
        </ReplenishRoot>
        <BootLoading where={bootWhere} />
        {update}
        <Notices theme={theme.theme} mobile />
        <DialogHost />
      </PartCheckRoot>
    );
  return (
    <PartCheckRoot
      client={partClient}
      canEdit={partEditor}
      signedIn={cloudOpen(editing)}
    >
      <ReplenishRoot args={replenish} activeId={repActive} onGoTo={(item) => goToBox(pickOf(item))}>
      <CheckoutRoot args={replenish}>
      <ChunkError>
        <Suspense fallback={null}>
          <PcScreens
            hangarKey={hangarId}
            site={
              onSite && {
                store,
                setNotice,
                viewRef: siteViewRef,
                cameBack: enteredRef.current,
                devToggle,
                flying,
                onEnter: transition.enter,
                onGoToBox: goToBox,
                onRestoreDefault: restoreDefault,
                cloud,
                theme,
                flyRef: refs.flyRef,
                returnRef: refs.returnRef,
              }
            }
            hangar={
              hangarId && {
                active: !onSite,
                flying,
                store,
                setNotice,
                devToggle: onSite ? null : devToggle,
                onLeave: transition.leave,
                onEnterOther: transition.hop,
                onGoToBox: goToBox,
                pickRef,
                pickTick,
                arriveRef: refs.arriveRef,
                doorRef: refs.doorRef,
                cloud,
                theme,
              }
            }
          />
        </Suspense>
      </ChunkError>
      </CheckoutRoot>
      </ReplenishRoot>
      <BootLoading where={bootWhere} />
      {update}
      <Notices theme={theme.theme} />
      <DialogHost />
    </PartCheckRoot>
  );
}
