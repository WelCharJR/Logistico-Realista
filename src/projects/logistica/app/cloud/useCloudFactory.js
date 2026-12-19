import { useEffect, useRef, useState } from "react";
import { createCloudSync, SITE_ID } from "./cloudSync.js";
import { createSupabaseApi } from "./supabaseApi.js";
import { applyRemoteEvent } from "./applyRemote.js";
import { mergeBoot } from "./bootMerge.js";
import { backupOnClose, canEdit, closedNow, cloudOpen, deniedText, lostAccessText } from "./editState.js";
import { PENDING_KEY } from "./cloudSync.js";
import { gaviaoPeixotoFactory } from "../../domain/demo/gaviaoPeixoto.js";
import { removeBuilding, renameBuildingId } from "../../domain/factory/cloudDiff.js";
import { nextBuildingId } from "../../domain/factory/ids.js";
import { downloadBackup } from "../backupFile.js";
import { createPullTimer } from "./pullTimer.js";
import { isTypingTarget } from "../../domain/ui/typing.js";
import { askConfirm } from "../../ui/common/dialogs.js";
import { conflictText, mergeText } from "../../domain/cloud/mergeText.js";

const who = (name) => name || "Outra pessoa";
const sessionId = () => globalThis.crypto?.randomUUID?.() ?? String(Math.random()).slice(2);
// mudanças guardadas esperando envio (lidas do aparelho: o envio já pode ter sido desligado)
function pendingInStorage() {
  try {
    return Object.keys(JSON.parse(globalThis.localStorage?.getItem(PENDING_KEY))?.pending || {}).length;
  } catch {
    return 0;
  }
}
const label = (id) => (id === SITE_ID ? "pátio" : id);

// Gesto em andamento: botão do mouse (ou dedo) apertado, ou digitando num campo. Uma mudança remota
// espera ele terminar (senão a peça arrastada ou o texto sendo digitado mudaria debaixo da mão).
function createBusy() {
  let pressed = 0;
  const down = () => (pressed += 1);
  const up = () => (pressed = 0);
  window.addEventListener("pointerdown", down, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", up, true);
  const typing = () => isTypingTarget(document.activeElement);
  return {
    isBusy: () => pressed > 0 || typing(),
    isPressed: () => pressed > 0,
    dispose() {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    },
  };
}

// Liga a fábrica do app (useLayoutStore) à nuvem: ao abrir, carrega a da nuvem (mantendo o que ficou
// pendente aqui); a cada mudança local de um editor, envia os prédios alterados (mesmo durante a
// primeira leitura: entram na fila); mudanças de outras pessoas entram na fábrica com aviso. Dados de
// teste (devData) e app sem configuração da nuvem: não faz nada. Devolve { status } para a barra.
export function useCloudFactory({ client, store, devData, setNotice, state, ready = true }) {
  const [status, setStatus] = useState(null); // "synced" | "saving" | "offline"
  const [pending, setPending] = useState(0); // mudanças guardadas no aparelho esperando envio
  const [conflict, setConflict] = useState(false); // conflito recente (backup baixado): 15 s no indicador
  const conflictTimer = useRef(null);
  const [empty, setEmpty] = useState(false); // nuvem sem fábrica: um editor pode enviar a dele
  const [loaded, setLoaded] = useState(false); // a fábrica da nuvem já entrou na tela nesta sessão
  const syncRef = useRef(null);
  const prevRef = useRef(store.factory); // última fábrica já conciliada com a nuvem
  const live = useRef({});
  const deniedSaved = useRef(false); // backup de "sem permissão" já baixado nesta reconexão
  live.current = { store, state, setNotice };

  const apply = (next, changedId) => {
    prevRef.current = next;
    syncRef.current?.setLatest(next);
    live.current.store.applyRemote(next, changedId);
  };
  const say = (text) => live.current.setNotice(text);

  // sem login a nuvem fica fechada (o banco recusa a leitura): nem liga — senão a leitura vazia
  // pareceria "nuvem sem fábrica" e, ao entrar, ofereceria sobrescrever a fábrica de todos
  const open = cloudOpen(state);
  const openRef = useRef(open);
  openRef.current = open;
  // saiu da conta (ou perdeu o acesso): a cópia da fábrica de todos (e a fila do que não subiu) sai
  // deste aparelho, e volta a planta de exemplo — sem isso a fábrica fechada continuaria à vista e no
  // navegador. Perdeu o acesso com mudanças que não subiram: elas vão antes para um backup.
  const wasOpen = useRef(open);
  const leavingRef = useRef(false); // a pessoa escolheu sair (já confirmou descartar o que não subiu)
  useEffect(() => {
    const closed = closedNow(wasOpen.current, open);
    wasOpen.current = open;
    if (open) leavingRef.current = false;
    if (!closed || !client || devData) return;
    const pending = pendingInStorage();
    if (backupOnClose({ pending, leaving: leavingRef.current })) {
      downloadBackup(prevRef.current, new Date(), "backup-sem-acesso");
      say(lostAccessText(pending));
    }
    globalThis.localStorage?.removeItem(PENDING_KEY);
    live.current.store.applyRemote(gaviaoPeixotoFactory(), "*");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!client || devData || !open) return;
    const busy = createBusy();
    const sid = sessionId(); // cada aba é uma sessão: o eco das próprias mudanças é ignorado
    const sync = createCloudSync({
      api: createSupabaseApi(client, { sessionId: sid }),
      storage: globalThis.localStorage,
      sessionId: sid,
      isBusy: busy.isBusy,
      isPressed: busy.isPressed,
      onStatus(s) {
        if (s === "synced") deniedSaved.current = false;
        setStatus(s);
        setPending(syncRef.current?.pendingCount() ?? 0);
      },
      onRemote(ev) {
        const next = applyRemoteEvent(prevRef.current, ev);
        if (next === prevRef.current) return;
        const id = ev.table === "site" ? SITE_ID : ev.id;
        apply(next, id);
        const s = live.current.store;
        if (s.mode === "hangar" && id === s.activeId) say(ev.type === "delete" ? `${id} foi removido por ${who(ev.updated_by)}.` : `${who(ev.updated_by)} alterou este hangar.`);
      },
      onConflict(id, _local, remote) {
        downloadBackup(prevRef.current, new Date(), "backup-conflito-" + label(id));
        setConflict(true);
        clearTimeout(conflictTimer.current);
        conflictTimer.current = setTimeout(() => setConflict(false), 15_000);
        const ev = id === SITE_ID ? { table: "site", type: "upsert", id, data: remote.data } : { table: "building", type: "upsert", id, ord: remote.ord, data: remote.data };
        apply(applyRemoteEvent(prevRef.current, ev), id);
        say(conflictText({ where: label(id), by: remote.updated_by }));
      },
      // outra pessoa gravou o mesmo prédio (ou o pátio) antes: o envio juntou as duas versões
      onMerged(id, data, { conflicts, lost, by }) {
        if (lost) {
          downloadBackup(prevRef.current, new Date(), "backup-conflito-" + label(id));
          setConflict(true);
          clearTimeout(conflictTimer.current);
          conflictTimer.current = setTimeout(() => setConflict(false), 15_000);
        }
        const ev = id === SITE_ID ? { table: "site", type: "upsert", id, data } : { table: "building", type: "upsert", id, data }; // fica na posição daqui
        apply(applyRemoteEvent(prevRef.current, ev), id);
        say(mergeText({ where: label(id), by, conflicts, lost }));
      },
      onGone(id, by) {
        apply(applyRemoteEvent(prevRef.current, { table: "building", type: "delete", id }), id);
        say(`${id} foi removido por ${who(by)}.`);
      },
      // a nuvem recusou (a conta perdeu a permissão de editar): o que estava aqui vai para um backup
      // (uma vez por reconexão) e fica a versão da nuvem
      onDenied(id, remote) {
        if (!deniedSaved.current) downloadBackup(prevRef.current, new Date(), "backup-sem-permissao-" + label(id));
        deniedSaved.current = true;
        if (remote) apply(applyRemoteEvent(prevRef.current, { table: "building", type: "upsert", id, ord: remote.ord, data: remote.data }), id);
        say(deniedText(id));
      },
      // outra pessoa criou um prédio com o mesmo código ao mesmo tempo: o nosso ganha o próximo livre
      onIdTaken(id) {
        const before = prevRef.current;
        const fresh = nextBuildingId([...before.buildings, { id }], id.split("-")[0]);
        const renamed = renameBuildingId(before, id, fresh);
        apply(renamed, "*");
        sync.change(removeBuilding(before, id), renamed); // não apaga o prédio do outro na nuvem
        void sync.setOnline(true); // traz o prédio do outro
        say(`O código ${id} já foi usado por outra pessoa; o seu prédio virou ${fresh}.`);
      },
    });
    syncRef.current = sync;
    sync.setLatest(prevRef.current);
    sync.start(); // escuta antes de ler: nada do que mudar durante a leitura se perde
    let alive = true;
    sync.load().then((res) => {
      if (!alive || !res) return; // sem rede: segue com a cópia do navegador (tenta de novo sozinho)
      if (res.empty) return setEmpty(true);
      const merged = mergeBoot(prevRef.current, res, sync.pendingOf);
      if (merged) apply(merged, "*");
      setLoaded(true);
    });
    const goOnline = () => void sync.setOnline(true);
    const goOffline = () => void sync.setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    // ao voltar para o app e a cada 5 min: envia o pendente e relê a nuvem (além do tempo real)
    const pulls = createPullTimer({ pull: () => sync.setOnline(true) });
    return () => {
      alive = false;
      setLoaded(false);
      pulls.dispose();
      clearTimeout(conflictTimer.current);
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      if (openRef.current) void sync.flush(); // ao sair da conta o envio já foi feito antes (flush); sem sessão seria recusado
      sync.dispose();
      busy.dispose();
      syncRef.current = null;
    };
  }, [client, devData, open]);

  // nuvem vazia e quem abriu é editor: oferece enviar a fábrica inteira deste computador (sem isso,
  // nada sobe: um pedaço da fábrica sozinho apagaria a dos outros ao abrir)
  useEffect(() => {
    if (!empty || !canEdit(state) || state === "local") return;
    setEmpty(false);
    askConfirm({ title: "Enviar a fábrica deste computador?", body: "A nuvem ainda não tem fábrica. A deste computador passa a ser a fábrica de todos.", confirm: "Enviar" }).then((ok) => {
      if (!ok) return;
      syncRef.current?.seed(store.factory);
      prevRef.current = store.factory;
    });
  }, [empty, state]); // eslint-disable-line react-hooks/exhaustive-deps

  // mudança local: um editor envia (ou deixa na fila); quem não edita só acompanha
  useEffect(() => {
    const sync = syncRef.current;
    const prev = prevRef.current;
    prevRef.current = store.factory;
    if (!sync || prev === store.factory) return;
    if (canEdit(state) && state !== "local") sync.change(prev, store.factory);
    else sync.setLatest(store.factory);
    setPending(sync.pendingCount());
  }, [store.factory]); // eslint-disable-line react-hooks/exhaustive-deps

  const on = client && !devData;
  // enviar o que falta antes de sair da conta (depois disso o banco recusa); devolve o que sobrou
  const flush = async () => {
    const sync = syncRef.current;
    if (!sync) return 0;
    await sync.flush();
    return sync.pendingCount();
  };
  const markLeaving = () => (leavingRef.current = true);
  if (on && !ready) return { status: null, loaded: false, pending: 0, conflict: false, flush, markLeaving }; // ainda lendo a sessão salva
  if (on && !open) return { status: "locked", loaded: false, pending: 0, conflict: false, flush, markLeaving };
  return { status: on ? status : null, loaded, pending: on ? pending : 0, conflict: on && conflict, flush, markLeaving };
}
