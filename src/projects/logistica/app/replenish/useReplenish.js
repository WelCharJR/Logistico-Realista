import { useCallback, useEffect, useMemo, useState } from "react";
import { cloudOpen } from "../cloud/editState.js";
import { layoutOf, withLayout } from "../../domain/factory/factory.js";
import { buildQueue, openCount, requestLabel } from "../../domain/replenish/queue.js";
import { actionFor, newRequest } from "../../domain/replenish/actions.js";
import { fillKanbanBox, pescadorOut, returnPescadorBox } from "../../domain/replenish/effects.js";
import { can as canDo } from "../../domain/replenish/permissions.js";
import { createReplenishApi } from "./replenishApi.js";
import { createLocalReplenish } from "./localReplenish.js";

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
  const changeLayout = (buildingId, fn) => {
    if (buildingId === store.activeId) return store.setLayout(fn);
    const b = factory.buildings.find((x) => x.id === buildingId);
    if (b) store.applySite(withLayout(factory, buildingId, fn(layoutOf(b))));
  };
  const answer = (res) => {
    if (res?.ok) merge(res.row);
    else if (res?.exists) {
      setNotice("Outra pessoa já registrou essa reposição.");
      reload();
    } else if (res?.changed) {
      setNotice("Esse item já foi mudado por outra pessoa.");
      reload();
    } else if (res?.denied) setNotice(DENIED);
    return Boolean(res?.ok);
  };
  const guard = (promise) => promise.then(answer, () => (setNotice(OFFLINE), false));

  const request = (target) => {
    if (!api || !canDo(role, "request")) return setNotice(DENIED);
    if (queue.some((i) => i.kind !== "sugestao" && sameBox(i, target.buildingId, target.targetKind, target.targetId, target.boxId))) return setNotice("Essa caixa já está na fila de reposição.");
    return guard(api.insert(newRequest(target, requestLabel(factory, target.buildingId, target.targetKind, target.targetId, target.boxId))));
  };
  const run = async (item, action) => {
    if (!api || !canDo(role, action, item.request, me)) return setNotice(DENIED);
    const plan = actionFor(item, action);
    const ok = await guard(plan.insert ? api.insert(plan.insert) : api.update(plan.update.id, plan.update.patch, { from: item.status }));
    if (!ok || !plan.effect) return;
    const at = new Date().toISOString();
    const fn = plan.effect === "fill" ? (l) => fillKanbanBox(l, item.targetId, item.boxId, at) : (l) => returnPescadorBox(l, item.targetId, item.boxId, at);
    changeLayout(item.buildingId, fn);
  };
  const saveCombos = (buildingId, kind, targetId, recurring) => {
    if (!canDo(role, "combos")) return setNotice(DENIED);
    const key = kind === "kanban" ? "kanbans" : "pescadores";
    changeLayout(buildingId, (l) => ({ ...l, [key]: (l[key] || []).map((t) => (t.id === targetId ? { ...t, recurring } : t)) }));
  };

  return {
    available: Boolean(api),
    queue,
    openCount: openCount(queue),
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
