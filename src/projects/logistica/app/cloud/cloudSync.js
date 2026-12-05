import { diffFactory, splitFactory } from "../../domain/factory/cloudDiff.js";

// Núcleo da sincronização com a nuvem (a API vem de fora: supabaseApi, ou uma falsa nos testes).
// - change(prev, next) marca os prédios que mudaram (e o pátio, "@site") como pendentes e agenda o
//   envio; mudanças seguidas dentro de delayMs viram um envio só.
// - Pendente feito com rede: vale a última mudança (grava sem conferir revisão).
// - Pendente feito sem rede (ou que sobrou de uma sessão anterior): só grava se a nuvem ainda estiver
//   na revisão de quando foi feito; senão a nuvem vale e onConflict(id, local, remota) avisa.
// - Mudanças remotas: as da própria sessão (eco) são ignoradas; as de um prédio com pendente local
//   ficam seguradas e são descartadas quando o envio local sai (o local é mais novo).
// Pendentes e revisões conhecidas ficam no navegador (PENDING_KEY) para sobreviver a recarregar.
export const PENDING_KEY = "logistica-nuvem-pendentes";
export const SITE_ID = "@site";

export function createCloudSync({ api, storage, sessionId, delayMs = 800, onRemote, onConflict, onGone, onIdTaken, onStatus = () => {} }) {
  const saved = read(storage);
  const revs = new Map(Object.entries(saved.revs || {}));
  // o que sobrou da sessão anterior é tratado como feito sem rede (confere revisão)
  const pending = new Map(Object.entries(saved.pending || {}).map(([id, p]) => [id, { ...p, offline: true }]));
  const known = new Set(); // prédios que existem na nuvem
  const held = new Map(); // mudanças remotas seguradas por prédio
  let latest = null; // última fábrica conhecida (o envio lê dela)
  let online = true;
  let timer = null;
  let running = null;
  let unsubscribe = null;
  let status = null;

  const setStatus = (s) => s !== status && onStatus((status = s));
  const persist = () => {
    try {
      storage?.setItem(PENDING_KEY, JSON.stringify({ pending: Object.fromEntries(pending), revs: Object.fromEntries(revs) }));
    } catch {
      /* navegador sem armazenamento: os pendentes valem só nesta sessão */
    }
  };
  const settle = () => setStatus(!online ? "offline" : pending.size ? "saving" : "synced");
  const mark = (id, extra = {}) => {
    const cur = pending.get(id);
    pending.set(id, { baseRev: cur ? cur.baseRev : revs.get(id) ?? null, offline: cur ? cur.offline || !online : !online, ...extra });
  };

  // aplica uma mudança remota (ou segura, se há envio local esperando)
  function receive(ev) {
    const id = ev.table === "site" ? SITE_ID : ev.id;
    if (ev.session_id && ev.session_id === sessionId) return;
    if (pending.has(id)) return void held.set(id, ev);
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

  async function sendOne(id, p) {
    const parts = splitFactory(latest);
    if (id === SITE_ID) {
      const res = await api.saveSite(parts.site, { expectRev: p.offline ? p.baseRev : null });
      if (res.conflict) return conflict(id, parts.site, res.remote);
      revs.set(id, res.rev);
      return;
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
      known.add(id);
      revs.set(id, res.rev);
      return;
    }
    const res = await api.updateBuilding(row, { expectRev: p.offline ? p.baseRev : null });
    if (res.gone) {
      known.delete(id);
      revs.delete(id);
      return onGone?.(id, res.updated_by ?? null);
    }
    if (res.conflict) return conflict(id, row.data, res.remote);
    revs.set(id, res.rev);
  }

  function conflict(id, local, remote) {
    revs.set(id, remote.rev);
    onConflict?.(id, local, remote);
  }

  async function run() {
    if (!online || !latest) return settle();
    setStatus("saving");
    for (const [id, p] of [...pending]) {
      try {
        await sendOne(id, p);
      } catch {
        online = false;
        for (const q of pending.values()) q.offline = true; // não subiu: na volta confere revisão
        break;
      }
      if (pending.get(id) === p) pending.delete(id); // mudou de novo durante o envio: fica para a próxima
      held.delete(id); // o local era mais novo
    }
    persist();
    settle();
    if (online && pending.size && [...pending.keys()].some((id) => !held.has(id))) schedule();
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), delayMs);
  }

  async function flush() {
    clearTimeout(timer);
    timer = null;
    while (running) await running;
    running = run().finally(() => (running = null));
    return running;
  }

  return {
    async load() {
      try {
        const res = await api.fetchAll();
        known.clear();
        for (const r of res.rows) {
          known.add(r.id);
          if (!pending.has(r.id)) revs.set(r.id, r.rev);
        }
        if (res.site && !pending.has(SITE_ID)) revs.set(SITE_ID, res.site.rev);
        persist();
        settle();
        return res;
      } catch {
        online = false;
        settle();
        return null;
      }
    },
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
      if (online) schedule();
    },
    setLatest: (f) => (latest = f),
    flush,
    isPending: (id) => pending.has(id),
    start() {
      unsubscribe = api.subscribe(receive);
    },
    // voltou a rede: envia o pendente e busca o que mudou enquanto estava sem conexão
    async setOnline(value) {
      online = value;
      settle();
      if (!value) return;
      await flush();
      if (!online) return;
      const before = new Set(known);
      const revsBefore = new Map(revs); // o que já se conhecia: só avisa o que mudou desde então
      const res = await this.load();
      if (!res) return;
      for (const r of res.rows) if (!pending.has(r.id) && revsBefore.get(r.id) !== r.rev) onRemoteIfNew(r);
      for (const id of before) if (!res.rows.some((r) => r.id === id) && !pending.has(id)) onRemote?.({ table: "building", type: "delete", id, updated_by: null });
    },
    dispose() {
      clearTimeout(timer);
      unsubscribe?.();
    },
  };

  function onRemoteIfNew(r) {
    if (r.session_id === sessionId) return;
    onRemote?.({ table: "building", type: "upsert", ...r });
  }
}

function read(storage) {
  try {
    return JSON.parse(storage?.getItem(PENDING_KEY)) || {};
  } catch {
    return {};
  }
}
