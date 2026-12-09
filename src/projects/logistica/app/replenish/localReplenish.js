// Fila de reposição sem nuvem: guardada no próprio navegador, com a mesma forma da tabela.
export const LOCAL_KEY = "logistica-reposicao-v1";
const MAX_ROWS = 500; // fechados mais antigos saem primeiro

let seq = 0;
const newId = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `local-${Date.now()}-${++seq}`);
const sameRecurring = (a, b) =>
  a.period && a.period === b.period && a.building_id === b.building_id && a.target_kind === b.target_kind && a.target_id === b.target_id && a.box_id === b.box_id;

export function createLocalReplenish(storage) {
  const read = () => {
    try {
      const rows = JSON.parse(storage?.getItem(LOCAL_KEY) || "[]");
      return Array.isArray(rows) ? rows.filter((r) => r && typeof r.id === "string") : [];
    } catch {
      return [];
    }
  };
  let rows = read();
  const listeners = new Set();
  const save = () => {
    const open = rows.filter((r) => r.status === "aberto" || r.status === "recolhido" || r.status === "pronto");
    const closed = rows.filter((r) => !open.includes(r)).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    rows = [...open, ...closed.slice(0, Math.max(0, MAX_ROWS - open.length))];
    try {
      storage?.setItem(LOCAL_KEY, JSON.stringify(rows));
    } catch {
      /* armazenamento cheio: a fila continua na memória desta aba */
    }
  };
  const emit = (r) => listeners.forEach((fn) => fn(r));
  return {
    async list() {
      return rows.slice();
    },
    async insert(fields) {
      if (rows.some((r) => sameRecurring(r, fields))) return { exists: true };
      const now = new Date().toISOString();
      const row = { ...fields, id: newId(), factory_id: "main", requested_by: "você", requester: "local", created_at: now, updated_by: "você", updated_at: now };
      rows.push(row);
      save();
      emit(row);
      return { ok: true, row };
    },
    // from: só muda se o status ainda for esse (outro editor pode ter mudado antes)
    async update(id, patch, { from = null } = {}) {
      const i = rows.findIndex((r) => r.id === id);
      if (i < 0) return { gone: true };
      if (from && rows[i].status !== from) return { changed: true };
      const row = { ...rows[i], ...patch, updated_by: "você", updated_at: new Date().toISOString() };
      rows[i] = row;
      save();
      emit(row);
      return { ok: true, row };
    },
    subscribe(onRow) {
      listeners.add(onRow);
      return () => listeners.delete(onRow);
    },
  };
}
