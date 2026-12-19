import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cloudOpen } from "../cloud/editState.js";
import { checkIn, checkOut } from "../../domain/tools/cabinetEdits.js";
import { checkoutMode, fromRow, historyByTool, mergeRows, openCheckouts, ownConflict, toolKey } from "../../domain/tools/checkouts.js";
import { areaTitle } from "../../domain/hangar/areaMembers.js";
import { badgeNames } from "../../domain/tools/badges.js";
import { isMine, refKey } from "../../domain/tools/toolbox.js";
import { createCheckoutApi } from "./checkoutApi.js";
import { batchNotice, giveBackBatch, takeBatch } from "./checkoutBatch.js";

const MINUTE = 60000;
const OFFLINE = "Não foi possível registrar (sem conexão?).";
const DENIED = "Sem permissão para isso nas retiradas de ferramentas.";
// badge: de quem é a chapinha emprestada (null: a própria, e o campo nem vai)
const fieldsOf = (buildingId, cabinetId, tool, area, badge = null) => ({ building_id: buildingId, cabinet_id: cabinetId, tool_id: tool.id, tool_label: label(tool), area_id: area?.id || null, area_name: area ? areaTitle(area).slice(0, 120) : null, ...(badge === null ? {} : { badge_owner_name: badge.trim().slice(0, 120) }) });
const label = (tool) => [tool.code, tool.name].filter(Boolean).join(" ").slice(0, 200) || tool.id;

// Retiradas do app. Na nuvem: tabela tool_checkouts (retira e devolve no nome da conta, nunca
// otimista: sem resposta do servidor, nada muda na tela). Sem nuvem (ou tabela ainda não criada):
// o campo `out` do layout, como antes ("Quem pegou?").
export function useToolCheckouts({ client, state, uid, onCloud, store, setNotice }) {
  const api = useMemo(() => (onCloud && client && cloudOpen(state) ? createCheckoutApi(client) : null), [onCloud, client, state]);
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | missing (sem a tabela) | error | ready
  const [now, setNow] = useState(() => Date.now());
  // mudanças que chegaram durante a última leitura da lista (a lista velha não pode apagá-las)
  const pending = useRef({ token: null, rows: new Map() });
  const merge = useCallback((row) => {
    pending.current.rows.set(row.id, row);
    setRows((list) => mergeRows(list, [row]));
  }, []);
  // lista nova da nuvem; null = a tabela não existe (controle desligado, como hoje)
  const load = useCallback(() => {
    const token = {};
    pending.current = { token, rows: new Map() };
    return api.list().then(
      (list) => {
        if (pending.current.token !== token) return list; // outra leitura mais nova está a caminho
        if (list) setRows(mergeRows(list, [...pending.current.rows.values()]));
        setStatus(list ? "ready" : "missing");
        return list;
      },
      () => (setStatus((s) => (s === "ready" ? s : "error")), undefined), // já carregada: segue com a lista que tem
    );
  }, [api]);
  useEffect(() => {
    setRows([]);
    setStatus("loading");
    if (!api) return undefined;
    let stop = () => {};
    let alive = true;
    // só assina o tempo real com a tabela existindo; ao reconectar, relê a lista
    load().then((list) => {
      if (alive && list !== null) stop = api.subscribe(merge, load);
    });
    return () => ((alive = false), stop());
  }, [api, load, merge]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), MINUTE);
    return () => clearInterval(t);
  }, []);

  const mode = checkoutMode(Boolean(api), status);
  const cloud = mode === "cloud";
  const myUid = onCloud ? uid || null : "local";
  // contas feitas uma vez por lista (o card, a cena e a Conferência perguntam várias vezes por tela)
  const history = useMemo(() => historyByTool(rows), [rows]);
  const openCache = useRef(new WeakMap()); // layout -> { buildingId, source, map }
  const source = cloud ? rows : null;
  const open = (buildingId, layout) => {
    const hit = openCache.current.get(layout);
    if (hit && hit.buildingId === buildingId && hit.source === source) return hit.map;
    const map = openCheckouts(layout, buildingId, source || []);
    openCache.current.set(layout, { buildingId, source, map });
    return map;
  };

  const changeLayout = (buildingId, fn) => store.updateBuildings(new Map([[buildingId, fn]]));
  // conflito: relê a lista; se quem retirou/devolveu foi a própria pessoa (resposta perdida), deu certo
  const answer = async (res, mine) => {
    if (res?.ok) return merge(res.row), true;
    if (res?.denied) return setNotice(DENIED), load(), false;
    const list = await load();
    if (list && ownConflict(list, myUid, mine)) return true;
    setNotice(res?.exists ? "Outra pessoa acabou de retirar esta ferramenta." : "Esta retirada já foi devolvida por outra pessoa.");
    return false;
  };
  const call = (p, mine) => p.then((res) => answer(res, mine), () => (setNotice(OFFLINE), false));
  // lote: aplica o que o servidor confirmou (e a lista relida, se houve) e dá um aviso só
  const settle = ({ results, rows: done, list }) => {
    done.forEach((r) => pending.current.rows.set(r.id, r)); // uma lista pedida antes do lote não apaga o que ele gravou
    setRows((old) => mergeRows(mergeRows(old, list || []), done));
    setNotice(batchNotice(results));
    return results;
  };

  return {
    mode,
    status,
    role: onCloud ? state : "local",
    uid: myUid,
    now,
    open,
    // últimas retiradas da ferramenta (a mais nova primeiro), até 5
    history: (buildingId, cabinetId, toolId) => (history.get(toolKey(buildingId, cabinetId, toolId)) || []).slice(0, 5),
    // retiradas abertas da pessoa, para a conta das chapinhas: na nuvem, de todos os hangares
    mine: (me, buildingId, layout) => (cloud ? rows.filter((r) => !r.returned_at && r.taken_by === uid).map(fromRow) : [...open(buildingId, layout).values()].filter((c) => isMine(c, me))),
    // nomes para sugerir em "De quem é a chapinha?"
    names: () => badgeNames(rows.map(fromRow), rows.find((r) => r.taken_by === uid)?.taken_by_name || ""),
    // area: área do hangar (ou null). Só na nuvem (sem ela o card usa o "Quem pegou?" do layout).
    take: async (buildingId, cabinet, tool, area, badge = null) => {
      if (!cloud) return false;
      return call(api.take(fieldsOf(buildingId, cabinet.id, tool, area, badge)), { key: toolKey(buildingId, cabinet.id, tool.id) });
    },
    giveBack: async (c) => {
      if (c.legacy) return changeLayout(c.buildingId, (l) => checkIn(l, c.cabinetId, c.toolId)), true; // marcação antiga: limpa o `out` do layout
      return call(api.giveBack(c.id), { id: c.id });
    },
    // caixa de ferramentas: várias de uma vez. items: [{ ref: { cabinetId, toolId }, tool }];
    // badges: Map "gaveteiro|ferramenta" -> dono da chapinha emprestada.
    // devolvem [{ key, status }] (checkoutBatch.js). Sem nuvem: o `out` de todas numa mudança só.
    takeMany: async (buildingId, items, area, who, badges = new Map()) => {
      const badgeOf = (i) => badges.get(refKey(i.ref)) ?? null;
      if (cloud) return settle(await takeBatch(api, items.map((i) => fieldsOf(buildingId, i.ref.cabinetId, i.tool, area, badgeOf(i))), { uid: myUid }));
      if (mode !== "local") return items.map((i) => ({ key: toolKey(buildingId, i.ref.cabinetId, i.ref.toolId), status: "offline" }));
      const at = Date.now();
      changeLayout(buildingId, (l) => items.reduce((acc, i) => checkOut(acc, i.ref.cabinetId, i.ref.toolId, who, at, badgeOf(i)), l));
      return items.map((i) => ({ key: toolKey(buildingId, i.ref.cabinetId, i.ref.toolId), status: "ok" }));
    },
    giveBackMany: async (buildingId, checkouts) => {
      if (cloud) return settle(await giveBackBatch(api, checkouts, { uid: myUid }));
      if (mode !== "local") return checkouts.map((c) => ({ key: c.key, status: "offline" }));
      changeLayout(buildingId, (l) => checkouts.reduce((acc, c) => checkIn(acc, c.cabinetId, c.toolId), l));
      return checkouts.map((c) => ({ key: c.key, status: "ok" }));
    },
  };
}
