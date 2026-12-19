// Várias retiradas ou devoluções de uma vez (caixa de ferramentas): uma gravação por ferramenta, em
// paralelo, para uma recusada não derrubar as outras. O que não deu certo de primeira é conferido na
// lista do servidor (uma releitura por lote): a resposta pode ter se perdido com a gravação feita.
import { ownConflict, toolKey } from "../../domain/tools/checkouts.js";

async function runBatch(api, items, call, resolve) {
  const answers = await Promise.all(items.map((item) => Promise.resolve().then(() => call(item)).catch(() => ({ offline: true }))));
  const list = answers.every((a) => a?.ok || a?.denied) ? null : await api.list().catch(() => null);
  const results = items.map((item, i) => {
    const a = answers[i] || { offline: true };
    const base = { key: item.key, label: item.label };
    if (a.ok) return { ...base, status: "ok" };
    if (a.denied) return { ...base, status: "denied" };
    return { ...base, ...(list ? resolve(item, a, list) : { status: "offline" }) };
  });
  return { results, rows: answers.filter((a) => a?.ok).map((a) => a.row), list };
}

// fieldsList: as linhas como em checkoutApi.take
export function takeBatch(api, fieldsList, { uid }) {
  const items = fieldsList.map((f) => ({ key: toolKey(f.building_id, f.cabinet_id, f.tool_id), label: f.tool_label, fields: f }));
  return runBatch(api, items, (i) => api.take(i.fields), (item, _a, list) => {
    if (ownConflict(list, uid, { key: item.key })) return { status: "ok" };
    const other = list.find((r) => !r.returned_at && toolKey(r.building_id, r.cabinet_id, r.tool_id) === item.key);
    return other ? { status: "taken", who: other.taken_by_name || "Outra pessoa" } : { status: "offline" };
  });
}

// checkouts: retiradas abertas (fromRow)
export function giveBackBatch(api, checkouts, { uid }) {
  const items = checkouts.map((c) => ({ key: c.key, label: c.toolLabel, id: c.id }));
  return runBatch(api, items, (i) => api.giveBack(i.id), (item, a, list) => {
    if (ownConflict(list, uid, { id: item.id })) return { status: "ok" };
    const row = list.find((r) => r.id === item.id);
    if (row?.returned_at) return { status: "returned" };
    return { status: a.changed ? "denied" : "offline" }; // respondeu sem gravar e segue aberta: o servidor recusou
  });
}

// Um aviso só para o lote (null: tudo certo).
export function batchNotice(results) {
  const parts = [];
  for (const r of results) {
    if (r.status === "taken") parts.push(`${r.label}: ${r.who} acabou de retirar.`);
    if (r.status === "returned") parts.push(`${r.label}: já devolvida por outra pessoa.`);
  }
  if (results.some((r) => r.status === "denied")) parts.push("Sem permissão para isso nas retiradas de ferramentas.");
  const off = results.filter((r) => r.status === "offline").length;
  if (off) parts.push(`${off} ${off === 1 ? "não registrada" : "não registradas"} (sem conexão?).`);
  return parts.join(" ") || null;
}
