import { diffFactory, splitFactory } from "../../domain/factory/cloudDiff.js";

// Núcleo da sincronização com a nuvem (a API vem de fora: supabaseApi, ou uma falsa nos testes).
// - change(prev, next) marca os prédios que mudaram (e o pátio, "@site") como pendentes e agenda o
//   envio; mudanças seguidas dentro de delayMs viram um envio só. Nada sobe antes de a nuvem ter
//   sido lida (load) nem enquanto ela está vazia (só seed, a fábrica inteira, sobe aí).
// - Pendente feito com rede: vale a última mudança (grava sem conferir revisão).
// - Pendente feito sem rede (ou que sobrou de uma sessão anterior): só grava se a nuvem ainda estiver
//   na revisão de quando foi feito; senão a nuvem vale e onConflict(id, local, remota) avisa.
// - Mudanças remotas: as da própria sessão (eco) são ignoradas; as de um prédio com pendente local
//   são descartadas quando o envio local sai (o local é mais novo); durante um gesto (isBusy:
//   arrastando, digitando) esperam ele terminar.
// - Falha no envio: "sem conexão" e nova tentativa sozinha (espera crescente até 1 min).
// Pendentes e revisões conhecidas ficam no navegador (PENDING_KEY) para sobreviver a recarregar.
export const PENDING_KEY = "logistica-nuvem-pendentes";
export const SITE_ID = "@site";
const DROPPED = new Set(["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"]);

export function createCloudSync({ api, storage, sessionId, delayMs = 800, loadTimeoutMs = 8000, retryMs = 5000, isBusy = () => false, onRemote, onConflict, onGone, onIdTaken, onDenied, onStatus = () => {} }) {
  const saved = read(storage);
  const revs = new Map(Object.entries(saved.revs || {}));
  // o que sobrou da sessão anterior é tratado como feito sem rede (confere revisão)
  const pending = new Map(Object.entries(saved.pending || {}).map(([id, p]) => [id, { ...p, offline: true }]));
  const known = new Set(); // prédios que existem na nuvem
  const held = new Map(); // mudanças remotas seguradas (por id)
  let latest = null; // última fábrica conhecida (o envio lê dela)
  let online = true, loaded = false, empty = false, dropped = false;
  let timer = null, retryTimer = null, holdTimer = null, running = null, unsubscribe = null, status = null;
  let backoff = retryMs;

  const setStatus = (s) => s !== status && onStatus((status = s));
  const persist = () => {
    try {
      storage?.setItem(PENDING_KEY, JSON.stringify({ pending: Object.fromEntries(pending), revs: Object.fromEntries(revs) }));
    } catch {
      /* navegador sem armazenamento: os pendentes valem só nesta sessão */
    }
  };
  // "synced" só depois de a nuvem responder (lida) e sem nada pendente: nunca um verde falso
  const settle = () => setStatus(!online ? "offline" : pending.size && !empty ? "saving" : loaded ? "synced" : status);
  const mark = (id, extra = {}) => {
    const cur = pending.get(id);
    pending.set(id, { baseRev: cur ? cur.baseRev : revs.get(id) ?? null, offline: cur ? cur.offline || !online : !online, ...extra });
  };
  const canSend = () => online && loaded && !empty && latest;

  // ---------- recebendo ----------
  function apply(ev) {
    const id = ev.table === "site" ? SITE_ID : ev.id;
    if (ev.type === "delete") {
      known.delete(id);
      revs.delete(id);
    } else {
      if (id !== SITE_ID) known.add(id);
      revs.set(id, ev.rev);
    }
    persist();
    onRemote?.(ev);
  }
  function receive(ev) {
    if (ev.session_id && ev.session_id === sessionId) return;
    const id = ev.table === "site" ? SITE_ID : ev.id;
    if (pending.has(id) || isBusy()) {
      held.set(id, ev);
      return void watchHeld();
    }
    apply(ev);
  }
  // solta o que foi segurado por gesto, quando o gesto termina (o segurado por pendente é descartado no envio)
  function watchHeld() {
    if (holdTimer) return;
    holdTimer = setInterval(() => {
      if (isBusy()) return;
      for (const [id, ev] of [...held]) {
        if (pending.has(id)) continue;
        held.delete(id);
        apply(ev);
      }
      if (![...held.keys()].some((id) => !pending.has(id))) {
        clearInterval(holdTimer);
        holdTimer = null;
      }
    }, 150);
  }

  // ---------- enviando ----------
  async function sendOne(id, p) {
    const parts = splitFactory(latest);
    if (id === SITE_ID) {
      const res = await api.saveSite(parts.site, { expectRev: p.offline ? p.baseRev : null });
      if (res.conflict && res.remote) return conflict(id, parts.site, res.remote);
      if (!res.ok) return;
      revs.set(id, res.rev);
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
      known.add(id);
      revs.set(id, res.rev);
      return true;
    }
    const res = await api.updateBuilding(row, { expectRev: p.offline ? p.baseRev : null });
    if (res.gone) {
      known.delete(id);
      revs.delete(id);
      return onGone?.(id, res.updated_by ?? null);
    }
    if (res.denied) {
      revs.set(id, res.remote.rev);
      return onDenied?.(id, res.remote);
    }
    if (res.conflict) return conflict(id, row.data, res.remote);
    revs.set(id, res.rev);
    return true;
  }
  function conflict(id, local, remote) {
    revs.set(id, remote.rev);
    onConflict?.(id, local, remote);
  }

  async function run() {
    if (!canSend()) return settle();
    if (!pending.size) return; // nada a enviar: quem decide o status é a próxima leitura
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
      if (pending.get(id) === p) pending.delete(id); // mudou de novo durante o envio: fica para a próxima
      else if (sent === true && pending.has(id)) pending.get(id).baseRev = revs.get(id); // a base agora é o que acabou de subir
      held.delete(id); // o local era mais novo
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
        if (!pending.has(r.id)) revs.set(r.id, r.rev);
      }
      if (res.site && !pending.has(SITE_ID)) revs.set(SITE_ID, res.site.rev);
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
    for (const r of res.rows) {
      if (pending.has(r.id) || revsBefore.get(r.id) === r.rev || r.session_id === sessionId) continue;
      onRemote?.({ table: "building", type: "upsert", ...r });
    }
    for (const id of before) if (!res.rows.some((r) => r.id === id) && !pending.has(id)) onRemote?.({ table: "building", type: "delete", id, updated_by: null });
    if (res.site && !pending.has(SITE_ID) && revsBefore.get(SITE_ID) !== res.site.rev && res.site.session_id !== sessionId) {
      onRemote?.({ table: "site", type: "upsert", id: SITE_ID, ...res.site });
    }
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
      clearInterval(holdTimer);
      unsubscribe?.();
    },
  };
}

function read(storage) {
  try {
    return JSON.parse(storage?.getItem(PENDING_KEY)) || {};
  } catch {
    return {};
  }
}
