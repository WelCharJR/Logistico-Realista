import { diffFactory, replaceBuilding, splitFactory } from "../../domain/factory/cloudDiff.js";
import { placeOf, saveMerged } from "./cloudMerge.js";
import { createHeldRemote } from "./heldRemote.js";
import { remoteChanges } from "./remoteChanges.js";
import { PENDING_KEY, readPending, recoverBase, writePending } from "./pendingStore.js";

// Núcleo da sincronização com a nuvem (a API vem de fora: supabaseApi, ou uma falsa nos testes).
// - change(prev, next) marca os prédios que mudaram (e o pátio, "@site") como pendentes e agenda o
//   envio; mudanças seguidas dentro de delayMs viram um envio só. Nada sobe antes de a nuvem ter
//   sido lida (load) nem enquanto ela está vazia (só seed, a fábrica inteira, sobe aí).
// - Todo envio confere a revisão de que partiu; se outra pessoa gravou antes, junta as duas
//   (cloudMerge) e onMerged(id, dados, info) põe o juntado na tela. Sem a versão de partida: a
//   nuvem vale e onConflict avisa (backup).
// - Mudanças remotas: eco e atrasadas são ignoradas; as de um prédio com pendente esperam o envio
//   (que junta); durante um gesto (isBusy: arrastando, digitando) esperam ele terminar.
// - Falha no envio: "sem conexão" e nova tentativa sozinha (espera crescente até 1 min).
// Pendentes e revisões conhecidas ficam no navegador (PENDING_KEY) para sobreviver a recarregar.
export { PENDING_KEY };
export const SITE_ID = "@site";
const DROPPED = new Set(["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"]);

export function createCloudSync({ api, storage, sessionId, delayMs = 800, loadTimeoutMs = 8000, retryMs = 5000, isBusy = () => false, isPressed = () => false, onRemote, onConflict, onMerged, onGone, onIdTaken, onDenied, onStatus = () => {} }) {
  const saved = readPending(storage);
  const revs = new Map(Object.entries(saved.revs || {}));
  // o que sobrou da sessão anterior é tratado como feito sem rede (confere revisão)
  const pending = new Map(Object.entries(saved.pending || {}).map(([id, p]) => [id, { ...p, offline: true }]));
  const known = new Set(); // prédios que existem na nuvem
  const bases = new Map(); // o que a nuvem tem de cada um (a versão de partida para juntar)
  const ords = new Map(); // posição de cada prédio na lista, na nuvem
  let latest = null; // última fábrica conhecida (o envio lê dela)
  let online = true, loaded = false, empty = false, dropped = false;
  let timer = null, retryTimer = null, running = null, unsubscribe = null, status = null;
  let backoff = retryMs;

  const setStatus = (s) => s !== status && onStatus((status = s));
  const persist = () => writePending(storage, pending, revs);
  // "synced" só depois de a nuvem responder (lida) e sem nada pendente: nunca um verde falso
  const settle = () => setStatus(!online ? "offline" : pending.size && !empty ? "saving" : loaded ? "synced" : status);
  const mark = (id, extra = {}) => {
    const cur = pending.get(id);
    const base = cur ? cur.base : bases.get(id);
    pending.set(id, { baseRev: cur ? cur.baseRev : revs.get(id) ?? null, baseOrd: cur ? cur.baseOrd : ords.get(id) ?? null, offline: cur ? cur.offline || !online : !online, ...(base !== undefined && { base }), ...extra });
  };
  const canSend = () => online && loaded && !empty && latest;

  // ---------- recebendo ----------
  function apply(ev) {
    const id = ev.table === "site" ? SITE_ID : ev.id;
    if (ev.type === "delete") {
      known.delete(id);
      revs.delete(id);
      bases.delete(id);
    } else {
      if (id !== SITE_ID) known.add(id);
      revs.set(id, ev.rev);
      if (ev.data) bases.set(id, ev.data);
      if (ev.ord != null) ords.set(id, ev.ord);
    }
    persist();
    onRemote?.(ev);
  }
  function receive(ev) {
    if (ev.session_id && ev.session_id === sessionId) return;
    const id = ev.table === "site" ? SITE_ID : ev.id;
    if (ev.type !== "delete" && ev.rev != null && revs.has(id) && ev.rev <= revs.get(id)) return; // atrasado: já se conhece algo igual ou mais novo
    if (pending.has(id) || isBusy()) return held.hold(id, ev);
    apply(ev);
  }
  const held = createHeldRemote({ isBusy, isPending: (id) => pending.has(id), apply });

  // ---------- enviando ----------
  const expect = (p) => ({ expectRev: p.baseRev ?? null });
  const current = (id) => {
    const parts = splitFactory(latest);
    return id === SITE_ID ? parts.site : parts.buildings.find((r) => r.id === id)?.data;
  };
  // outra pessoa gravou antes: junta (cloudMerge), registra e põe o juntado na tela
  async function mergeAndSave(id, p, local, remote, save, localOrd) {
    const out = await saveMerged({ base: p.base, local, remote, offline: p.offline, save, now: () => current(id) });
    if (out?.gaveUp) return { retry: true };
    if (!out?.merged) return out?.res ?? null;
    (revs.set(id, out.res.rev), bases.set(id, out.merged));
    const place = placeOf(p.baseOrd, localOrd, out.remote.ord);
    if (place.clash) out.info.conflicts.push("posição na lista");
    if (localOrd != null) ords.set(id, place.ord);
    const ord = place.ord !== localOrd ? place.ord : undefined; // a posição do outro: o prédio muda de lugar aqui também
    latest = id === SITE_ID ? { ...out.screen, buildings: latest.buildings } : replaceBuilding(latest, id, out.screen, ord); // o próximo envio parte daqui
    onMerged?.(id, out.screen, { ...out.info, ord });
    return out.res;
  }

  async function sendOne(id, p) {
    const parts = splitFactory(latest);
    if (id === SITE_ID) {
      let res = await api.saveSite(parts.site, expect(p));
      if (res.conflict && res.remote) res = (await mergeAndSave(id, p, parts.site, res.remote, (data, rev) => api.saveSite(data, { expectRev: rev }))) ?? conflict(id, parts.site, res.remote);
      if (res?.retry) return "retry";
      if (res?.denied) return void (res.remote && (revs.set(id, res.remote.rev), bases.set(id, res.remote.data)), onDenied?.(id, null));
      if (!res?.ok) return;
      if (revs.get(id) === res.rev) return true; // já registrado pela junção
      revs.set(id, res.rev);
      bases.set(id, parts.site);
      return true;
    }
    if (p.delete || !parts.buildings.some((r) => r.id === id)) {
      if (known.has(id)) await api.deleteBuilding(id);
      known.delete(id);
      revs.delete(id);
      return;
    }
    const row = parts.buildings.find((r) => r.id === id);
    if (!known.has(id)) {
      const res = await api.insertBuilding(row);
      if (res.taken) return onIdTaken?.(id);
      if (res.denied) return onDenied?.(id, null);
      (known.add(id), revs.set(id, res.rev), bases.set(id, row.data), ords.set(id, row.ord));
      return true;
    }
    let res = await api.updateBuilding(row, expect(p));
    if (res.conflict && res.remote) {
      const save = (data, rev, remote) => api.updateBuilding({ ...row, ord: placeOf(p.baseOrd, row.ord, remote.ord).ord, data }, { expectRev: rev });
      const merged = await mergeAndSave(id, p, row.data, res.remote, save, row.ord);
      if (merged?.retry) return "retry";
      if (merged?.ok) return true;
      if (merged) res = merged; // sumiu ou foi recusado no meio da junção
    }
    if (res.gone) {
      known.delete(id);
      revs.delete(id);
      return onGone?.(id, res.updated_by ?? null);
    }
    if (res.denied) {
      revs.set(id, res.remote.rev);
      bases.set(id, res.remote.data);
      return onDenied?.(id, res.remote);
    }
    if (res.conflict) return conflict(id, row.data, res.remote);
    (revs.set(id, res.rev), bases.set(id, row.data), ords.set(id, row.ord));
    return true;
  }
  function conflict(id, local, remote) {
    revs.set(id, remote.rev);
    if (remote.data) bases.set(id, remote.data);
    onConflict?.(id, local, remote);
  }

  async function run() {
    if (!canSend()) return settle();
    if (!pending.size) return; // nada a enviar: quem decide o status é a próxima leitura
    if (isPressed()) return schedule(); // no meio de um arrasto: a junção não muda a peça debaixo da mão
    setStatus("saving");
    let failed = false;
    for (const [id, p] of [...pending]) {
      let sent = false;
      try {
        sent = await sendOne(id, p);
      } catch {
        failed = true;
        online = false;
        for (const q of pending.values()) q.offline = true; // não subiu: na volta confere revisão
        break;
      }
      if (sent === "retry") continue; // gravaram de novo a cada tentativa de juntar: fica para a próxima
      if (pending.get(id) === p) pending.delete(id); // mudou de novo durante o envio: fica para a próxima
      else if (sent === true && pending.has(id)) Object.assign(pending.get(id), { baseRev: revs.get(id), baseOrd: ords.get(id) ?? null, base: bases.get(id), offline: false }); // a base agora é o que acabou de subir (e o resto foi feito com rede)
      held.drop(id); // o envio já conferiu a revisão (e juntou, se preciso)
    }
    persist();
    settle();
    if (failed) return retryLater();
    backoff = retryMs;
    if (pending.size) schedule();
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), delayMs);
  }
  function retryLater() {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => void reconnect(), backoff);
    backoff = Math.min(backoff * 2, 60_000);
  }
  async function flush() {
    clearTimeout(timer);
    timer = null;
    while (running) await running;
    running = run().finally(() => (running = null));
    return running;
  }

  // ---------- lendo ----------
  async function load() {
    let limit;
    try {
      const res = await Promise.race([
        api.fetchAll(),
        new Promise((_, no) => (limit = setTimeout(() => no(new Error("sem resposta")), loadTimeoutMs))),
      ]);
      known.clear();
      for (const r of res.rows) {
        known.add(r.id);
        if (!pending.has(r.id)) (revs.set(r.id, r.rev), bases.set(r.id, r.data), ords.set(r.id, r.ord));
        else recoverBase(pending.get(r.id), r);
      }
      if (res.site && !pending.has(SITE_ID)) (revs.set(SITE_ID, res.site.rev), bases.set(SITE_ID, res.site.data));
      else if (res.site) recoverBase(pending.get(SITE_ID), res.site);
      loaded = true;
      online = true;
      empty = !res.site && !res.rows.length;
      persist();
      settle();
      if (pending.size && !empty) schedule(); // o que ficou da última vez sobe agora
      return { ...res, empty };
    } catch {
      online = false;
      settle();
      retryLater();
      return null;
    } finally {
      clearTimeout(limit);
    }
  }
  // busca a nuvem e avisa o que mudou desde a última leitura (prédios e pátio)
  async function refresh() {
    const before = new Set(known);
    const revsBefore = new Map(revs);
    const res = await load();
    if (!res) return;
    const isPending = (id) => pending.has(id);
    for (const ev of remoteChanges(res, { before, revsBefore, isPending, sessionId, SITE_ID })) onRemote?.(ev);
  }
  // tentar de novo: o status só muda quando a rede responder (ler ou enviar), sem pisca-pisca
  async function reconnect() {
    online = true;
    if (!loaded) {
      if (await load()) await flush(); // leu agora: o que ficou esperando sobe já
      return;
    }
    await flush();
    if (online) await refresh();
  }

  return {
    load,
    change(prev, next) {
      latest = next;
      if (!prev || prev === next) return;
      const d = diffFactory(prev, next);
      if (d.site) mark(SITE_ID);
      d.upserts.forEach((id) => mark(id, { delete: false }));
      d.deletes.forEach((id) => mark(id, { delete: true }));
      if (!d.site && !d.upserts.length && !d.deletes.length) return;
      persist();
      settle();
      if (canSend()) schedule();
    },
    // nuvem vazia: sobe a fábrica inteira (pátio e todos os prédios)
    seed(factory) {
      latest = factory;
      empty = false;
      mark(SITE_ID);
      for (const b of factory.buildings) mark(b.id, { delete: false });
      persist();
      settle();
      schedule();
    },
    setLatest: (f) => (latest = f),
    flush,
    isPending: (id) => pending.has(id),
    pendingCount: () => pending.size,
    pendingOf: (id) => pending.get(id) ?? null,
    start() {
      unsubscribe = api.subscribe(receive, (state) => {
        if (DROPPED.has(state)) dropped = true;
        else if (state === "SUBSCRIBED" && dropped) {
          dropped = false;
          if (loaded) void refresh();
        }
      });
    },
    // voltou a rede: lê (se ainda não leu), envia o pendente e busca o que mudou nesse meio-tempo
    async setOnline(value) {
      if (!value) {
        online = false;
        settle();
        return;
      }
      clearTimeout(retryTimer);
      await reconnect();
    },
    dispose() {
      clearTimeout(timer);
      clearTimeout(retryTimer);
      held.dispose();
      unsubscribe?.();
    },
  };
}
