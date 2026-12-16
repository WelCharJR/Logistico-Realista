// Junta duas edições do mesmo prédio (ou do pátio) feitas ao mesmo tempo, a partir da versão de que
// as duas partiram (base): o que só um lado mudou entra; o que os dois mudaram igual entra uma vez;
// o que os dois mudaram diferente fica com a versão local (a mais nova: é a que está sendo gravada;
// prefer "remote" quando a local é a mais velha, feita sem rede) e entra em `conflicts` (para avisar). Listas de itens com id (kanbans, áreas, caixas…) se juntam
// item a item: criados dos dois lados ficam; apagado de um lado sai, salvo se o outro lado o mudou.
// Listas sem id (pontos de um caminho) são um valor só.
import { canonical } from "./cloudDiff.js";

const same = (a, b) => a === b || canonical(a) === canonical(b);
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
// lista de itens com id único (id repetido: a lista inteira vira um valor só, para nada sumir)
const idList = (v) => v === undefined || (Array.isArray(v) && v.every((o) => isObj(o) && (typeof o.id === "string" || typeof o.id === "number")) && new Set(v.map((o) => o.id)).size === v.length);

export function merge3(base, local, remote, { prefer = "local" } = {}) {
  const conflicts = [];
  conflicts.preferRemote = prefer === "remote";
  const merged = mergeValue(base, local, remote, "", false, conflicts);
  return { merged, conflicts: [...new Set(conflicts)] };
}

// label: onde avisar ("kanbans K-01"); fixed: já está dentro de um item com id (fica o rótulo dele)
function mergeValue(b, l, r, label, fixed, conflicts) {
  if (same(l, r)) return l;
  if (same(b, l)) return r;
  if (same(b, r)) return l;
  if (isObj(l) && isObj(r) && (b === undefined || isObj(b))) return mergeObject(b ?? {}, l, r, label, fixed, conflicts);
  if (Array.isArray(l) && Array.isArray(r) && idList(b) && idList(l) && idList(r)) return mergeIds(b ?? [], l, r, label, fixed, conflicts);
  conflicts.push(label || "geral");
  // apagado de um lado mas mudado do outro: o trabalho de quem mudou não some
  if (l === undefined || r === undefined) return l ?? r;
  return conflicts.preferRemote ? r : l;
}

function mergeObject(b, l, r, label, fixed, conflicts) {
  const out = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r), ...Object.keys(b)])) {
    const v = mergeValue(b[k], l[k], r[k], fixed ? label : label ? `${label}.${k}` : k, fixed, conflicts);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function mergeIds(b, l, r, key, fixed, conflicts) {
  const byId = (list) => new Map(list.map((o) => [o.id, o]));
  const B = byId(b), L = byId(l), R = byId(r);
  const item = (id) => (fixed ? key : `${key} ${id}`);
  // ordem: a de quem reordenou (comparando só os itens que existem nos três); os dois: a local, com aviso
  const order = (list) => list.map((o) => o.id).filter((id) => B.has(id) && L.has(id) && R.has(id)).join("\u0000");
  const localMoved = order(l) !== order(b), remoteMoved = order(r) !== order(b);
  if (localMoved && remoteMoved && order(l) !== order(r)) conflicts.push(fixed ? key : `${key} (ordem)`);
  const remoteWins = remoteMoved && (!localMoved || conflicts.preferRemote); // os dois: a mais nova (local, ou a da nuvem se a local foi sem rede)
  const [first, second] = remoteWins ? [r, l] : [l, r];
  const ids = first.map((o) => o.id);
  // o que só o outro lado tem entra depois do mesmo vizinho de antes (não no fim)
  second.forEach((o, i) => {
    if (ids.includes(o.id)) return;
    const prev = second.slice(0, i).reverse().find((p) => ids.includes(p.id));
    ids.splice(prev ? ids.indexOf(prev.id) + 1 : 0, 0, o.id);
  });
  const out = [];
  for (const id of ids) {
    const v = mergeValue(B.get(id), L.get(id), R.get(id), item(id), true, conflicts);
    if (v !== undefined) out.push(v);
  }
  return out;
}
