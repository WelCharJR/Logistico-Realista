import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cloudOpen } from "../cloud/editState.js";
import { buildQueue, openCount, requestLabel } from "../../domain/replenish/queue.js";
import { actionFor, newRequest } from "../../domain/replenish/actions.js";
import { fillKanbanBox, pescadorOut, returnPescadorBox } from "../../domain/replenish/effects.js";
import { can as canDo } from "../../domain/replenish/permissions.js";
import { createReplenishApi } from "./replenishApi.js";
import { createLocalReplenish } from "./localReplenish.js";
import { cartPlans } from "./cartPlans.js";
import { canCancelNow, normalizeCart, settleDue } from "../../domain/replenish/cart.js";

const MINUTE = 60000;
const DENIED = "Sem permissão para isso na fila de reposição.";
const OFFLINE = "Não foi possível falar com a fila de reposição (sem conexão?).";
const browserStorage = () => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};
const sameBox = (i, buildingId, kind, targetId, boxId) => i.buildingId === buildingId && i.targetKind === kind && i.targetId === targetId && i.boxId === boxId;

// Fila de reposição do app: a loja (nuvem ou navegador), a fila calculada e os botões.
export function useReplenish({ client, state, uid, onCloud, store, setNotice }) {
  const open = onCloud ? cloudOpen(state) : true;
  const api = useMemo(() => (!onCloud ? createLocalReplenish(browserStorage()) : open && client ? createReplenishApi(client) : null), [onCloud, open, client]);
  const role = onCloud ? state : "local";
  const me = onCloud ? uid || null : "local";
  const [rows, setRows] = useState([]);
  const [now, setNow] = useState(() => Date.now());
  const merge = useCallback((row) => setRows((list) => (list.some((r) => r.id === row.id) ? list.map((r) => (r.id === row.id ? row : r)) : [...list, row])), []);
  const reload = useCallback(() => api?.list().then(setRows, () => setNotice(OFFLINE)), [api, setNotice]);

  useEffect(() => {
    setRows([]);
    if (!api) return undefined;
    reload();
    return api.subscribe(merge, reload);
  }, [api, reload, merge]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), MINUTE);
    return () => clearInterval(t);
  }, []);

  const factory = store.factory;
  const queue = useMemo(() => buildQueue(factory, rows, new Date(now)), [factory, rows, now]);

  // muda o layout de um hangar: o aberto pela tela; os outros pela fábrica
  const changeLayout = (buildingId, fn) => store.updateBuildings(new Map([[buildingId, fn]]));
  const answer = (res, quiet = false) => {
    if (res?.ok) merge(res.row);
    else if (quiet && (res?.exists || res?.changed)) reload(); // baixa do carrinho: outro editor já deu
    else if (res?.exists) {
      setNotice("Outra pessoa já registrou essa reposição.");
      reload();
    } else if (res?.changed) {
      setNotice("Esse item já foi mudado por outra pessoa.");
      reload();
    } else if (res?.denied) setNotice(DENIED);
    return Boolean(res?.ok);
  };
  const guard = (promise, quiet = false) => promise.then((r) => answer(r, quiet), () => (quiet || setNotice(OFFLINE), false));
  const plans = useMemo(() => cartPlans(factory, queue, new Date(now)), [factory, queue, now]);
  const roundsOf = (buildingId) => plans.get(buildingId)?.rounds || [];

  const request = (target) => {
    if (!api || !canDo(role, "request")) return setNotice(DENIED);
    if (queue.some((i) => i.kind !== "sugestao" && sameBox(i, target.buildingId, target.targetKind, target.targetId, target.boxId))) return setNotice("Essa caixa já está na fila de reposição.");
    return guard(api.insert(newRequest(target, requestLabel(factory, target.buildingId, target.targetKind, target.targetId, target.boxId))));
  };
  // grava a ação; devolve o efeito na fábrica (ou null). extra: campos a mais (baixa do carrinho).
  const record = async (item, action, extra = null, quiet = false) => {
    const plan = actionFor(item, action);
    const write = plan.insert ? api.insert({ ...plan.insert, ...extra }) : api.update(plan.update.id, { ...plan.update.patch, ...extra }, { from: item.status });
    if (!(await guard(write, quiet)) || !plan.effect) return null;
    const at = extra?.delivered_at || new Date().toISOString();
    return plan.effect === "fill" ? (l) => fillKanbanBox(l, item.targetId, item.boxId, at) : (l) => returnPescadorBox(l, item.targetId, item.boxId, at);
  };
  const run = async (item, action) => {
    if (!api || !canDo(role, action, item.request, me)) return setNotice(DENIED);
    if (action === "cancel" && !canCancelNow(item, roundsOf(item.buildingId), new Date())) return setNotice("O carrinho já saiu com esse pedido.");
    const fn = await record(item, action);
    if (fn) changeLayout(item.buildingId, fn);
  };
  // Baixa do carrinho: depois do fim calculado da volta, tudo dela é dado como reabastecido. Quem
  // grava é o app de um editor (ou o modo sem nuvem); as mudanças de cada hangar vão juntas.
  const settled = useRef(new Set());
  useEffect(() => {
    if (!api || !canDo(role, "attend")) return; // editor, administrador ou modo local
    const tag = (d) => `${d.item.key}|${d.action}|${d.roundAt}`; // a mesma caixa pode ir e voltar em voltas diferentes
    const due = [...plans.values()].flatMap((p) => settleDue(p.rounds, new Date(now))).filter((d) => !settled.current.has(tag(d)));
    if (!due.length) return;
    due.forEach((d) => settled.current.add(tag(d)));
    const one = (d) =>
      record(d.item, d.action === "return" ? "attend" : d.action, { round_at: d.roundAt, delivered_at: d.deliveredAt }, true)
        .catch(() => null)
        .then((fn) => fn || (settled.current.delete(tag(d)), null)) // falhou: tenta de novo no próximo minuto
        .then((fn) => fn && [d.item.buildingId, fn]);
    Promise.all(due.map(one)).then((done) => {
      const by = new Map();
      for (const [id, fn] of done.filter(Boolean)) by.set(id, [...(by.get(id) || []), fn]);
      if (by.size) store.updateBuildings(new Map([...by].map(([id, fns]) => [id, (l) => fns.reduce((acc, fn) => fn(acc), l)])));
    });
  }, [plans, role, api]); // eslint-disable-line react-hooks/exhaustive-deps
  const markReady = (item) => {
    if (!api || !canDo(role, "attend")) return setNotice(DENIED);
    return guard(api.update(item.request.id, { status: "pronto" }, { from: "recolhido" }));
  };
  const saveCart = (buildingId, cart) => {
    if (!canDo(role, "combos")) return setNotice(DENIED);
    changeLayout(buildingId, (l) => ({ ...l, cart: normalizeCart(cart) }));
  };
  const saveCombos = (buildingId, kind, targetId, recurring) => {
    if (!canDo(role, "combos")) return setNotice(DENIED);
    const key = kind === "kanban" ? "kanbans" : "pescadores";
    changeLayout(buildingId, (l) => ({ ...l, [key]: (l[key] || []).map((t) => (t.id === targetId ? { ...t, recurring } : t)) }));
  };

  return {
    available: Boolean(api),
    queue,
    now,
    openCount: openCount(queue),
    cartOf: (buildingId) => plans.get(buildingId) || null,
    allCarts: () => [...plans].map(([buildingId, p]) => ({ buildingId, rounds: p.rounds })),
    canCancel: (item) => canDo(role, "cancel", item?.request, me) && canCancelNow(item, roundsOf(item.buildingId), new Date()),
    markReady,
    saveCart,
    can: (action, item) => canDo(role, action, item?.request, me),
    request,
    cancel: (item) => run(item, "cancel"),
    pickUp: (item) => run(item, "pickUp"),
    attend: (item) => run(item, "attend"),
    saveCombos,
    findOpen: (buildingId, kind, targetId, boxId) => queue.find((i) => i.kind !== "sugestao" && sameBox(i, buildingId, kind, targetId, boxId)) || null,
    outFor: (buildingId) => pescadorOut(rows, buildingId),
  };
}
