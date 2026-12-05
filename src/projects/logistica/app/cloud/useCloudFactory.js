import { useEffect, useRef, useState } from "react";
import { createCloudSync, SITE_ID } from "./cloudSync.js";
import { createSupabaseApi } from "./supabaseApi.js";
import { applyRemoteEvent } from "./applyRemote.js";
import { canEdit } from "./editState.js";
import { joinFactory, removeBuilding, renameBuildingId } from "../../domain/factory/cloudDiff.js";
import { nextBuildingId } from "../../domain/factory/ids.js";
import { downloadBackup } from "../backupFile.js";

const EMPTY = { version: 2, site: null, buildings: [] }; // "nuvem vazia": tudo da fábrica local é novo
const who = (email) => email || "Outra pessoa";
const sessionId = () => globalThis.crypto?.randomUUID?.() ?? String(Math.random()).slice(2);

// Liga a fábrica do app (useLayoutStore) à nuvem: ao abrir, carrega a da nuvem (mantendo os
// prédios com mudança local ainda não enviada); a cada mudança local de um editor, envia os prédios
// alterados; mudanças de outras pessoas entram na fábrica com aviso. Dados de teste (devData) e
// app sem configuração da nuvem: não faz nada. Devolve { status } para o indicador da barra.
export function useCloudFactory({ client, store, devData, setNotice, state }) {
  const [status, setStatus] = useState(null); // "synced" | "saving" | "offline"
  const [empty, setEmpty] = useState(false); // nuvem sem fábrica: um editor pode enviar a dele
  const syncRef = useRef(null);
  const prevRef = useRef(store.factory); // última fábrica já conciliada com a nuvem
  const loadedRef = useRef(false);
  const live = useRef({});
  live.current = { store, state, setNotice };

  const apply = (next, changedId) => {
    prevRef.current = next;
    syncRef.current?.setLatest(next);
    live.current.store.applyRemote(next, changedId);
  };

  useEffect(() => {
    if (!client || devData) return;
    const sid = sessionId(); // cada aba é uma sessão: o eco das próprias mudanças é ignorado
    const sync = createCloudSync({
      api: createSupabaseApi(client, { sessionId: sid }),
      storage: globalThis.localStorage,
      sessionId: sid,
      onStatus: setStatus,
      onRemote(ev) {
        const next = applyRemoteEvent(prevRef.current, ev);
        if (next === prevRef.current) return;
        const id = ev.table === "site" ? SITE_ID : ev.id;
        apply(next, id);
        const { store: s, setNotice: say } = live.current;
        if (s.mode === "hangar" && id === s.activeId) say(ev.type === "delete" ? `${id} foi removido por ${who(ev.updated_by)}.` : `${who(ev.updated_by)} alterou este hangar.`);
      },
      onConflict(id, _local, remote) {
        downloadBackup(prevRef.current, new Date(), "backup-conflito-" + id.replace("@", ""));
        const ev = id === SITE_ID ? { table: "site", type: "upsert", id, data: remote.data } : { table: "building", type: "upsert", id, ord: remote.ord, data: remote.data };
        apply(applyRemoteEvent(prevRef.current, ev), id);
        live.current.setNotice(`O ${id === SITE_ID ? "pátio" : id} foi alterado por ${who(remote.updated_by)} enquanto você estava sem conexão; suas mudanças nele foram guardadas num backup.`);
      },
      onGone(id, by) {
        apply(applyRemoteEvent(prevRef.current, { table: "building", type: "delete", id }), id);
        live.current.setNotice(`${id} foi removido por ${who(by)}.`);
      },
      // outra pessoa criou um prédio com o mesmo código ao mesmo tempo: o nosso ganha o próximo livre
      onIdTaken(id) {
        const before = prevRef.current;
        const fresh = nextBuildingId([...before.buildings, { id }], id.split("-")[0]);
        const renamed = renameBuildingId(before, id, fresh);
        apply(renamed, "*");
        sync.change(removeBuilding(before, id), renamed); // não apaga o prédio do outro na nuvem
        void sync.setOnline(navigator.onLine !== false); // traz o prédio do outro
        live.current.setNotice(`O código ${id} já foi usado por outra pessoa; o seu prédio virou ${fresh}.`);
      },
    });
    syncRef.current = sync;
    let alive = true;
    sync.load().then((res) => {
      if (!alive) return;
      loadedRef.current = true;
      sync.start();
      if (!res) return sync.setLatest(prevRef.current); // sem rede: segue com a cópia do navegador
      if (!res.site && !res.rows.length) return setEmpty(true);
      const local = live.current.store.factory;
      // prédios com mudança local que ainda não subiu ficam com a versão local
      const rows = res.rows.map((r) => (sync.isPending(r.id) ? { ...r, data: local.buildings.find((b) => b.id === r.id) ?? r.data } : r));
      const site = res.site && !sync.isPending(SITE_ID) ? res.site.data : (({ buildings, ...rest }) => rest)(local);
      const cloud = joinFactory(site, rows);
      if (cloud) apply(cloud, "*");
      else sync.setLatest(local);
    });
    const goOnline = () => void sync.setOnline(true);
    const goOffline = () => void sync.setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      alive = false;
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      void sync.flush();
      sync.dispose();
      syncRef.current = null;
    };
  }, [client, devData]);

  // nuvem vazia e quem abriu é editor: oferece enviar a fábrica deste computador
  useEffect(() => {
    if (!empty || state !== "editor") return;
    setEmpty(false);
    if (!window.confirm("A nuvem ainda não tem fábrica. Enviar a fábrica deste computador? Ela passa a ser a fábrica de todos.")) return;
    syncRef.current.change(EMPTY, store.factory);
    prevRef.current = store.factory;
  }, [empty, state]); // eslint-disable-line react-hooks/exhaustive-deps

  // mudança local: um editor envia; quem não edita só acompanha
  useEffect(() => {
    const sync = syncRef.current;
    const prev = prevRef.current;
    prevRef.current = store.factory;
    if (!sync || !loadedRef.current || prev === store.factory) return;
    if (canEdit(state) && state !== "local") sync.change(prev, store.factory);
    else sync.setLatest(store.factory);
  }, [store.factory]); // eslint-disable-line react-hooks/exhaustive-deps

  return { status: client && !devData ? status : null };
}
