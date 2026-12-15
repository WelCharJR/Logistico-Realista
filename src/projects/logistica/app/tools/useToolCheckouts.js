import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cloudOpen } from "../cloud/editState.js";
import { checkIn } from "../../domain/tools/cabinetEdits.js";
import { checkoutMode, historyByTool, mergeRows, openCheckouts, ownConflict, toolKey } from "../../domain/tools/checkouts.js";
import { areaTitle } from "../../domain/hangar/areaMembers.js";
import { createCheckoutApi } from "./checkoutApi.js";

const MINUTE = 60000;
const OFFLINE = "Não foi possível registrar (sem conexão?).";
const DENIED = "Sem permissão para isso nas retiradas de ferramentas.";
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

  return {
    mode,
    status,
    role: onCloud ? state : "local",
    uid: myUid,
    now,
    open,
    // últimas retiradas da ferramenta (a mais nova primeiro), até 5
    history: (buildingId, cabinetId, toolId) => (history.get(toolKey(buildingId, cabinetId, toolId)) || []).slice(0, 5),
    // area: área do hangar (ou null). Só na nuvem (sem ela o card usa o "Quem pegou?" do layout).
    take: async (buildingId, cabinet, tool, area) => {
      if (!cloud) return false;
      const fields = { building_id: buildingId, cabinet_id: cabinet.id, tool_id: tool.id, tool_label: label(tool), area_id: area?.id || null, area_name: area ? areaTitle(area).slice(0, 120) : null };
      return call(api.take(fields), { key: toolKey(buildingId, cabinet.id, tool.id) });
    },
    giveBack: async (c) => {
      if (c.legacy) return changeLayout(c.buildingId, (l) => checkIn(l, c.cabinetId, c.toolId)), true; // marcação antiga: limpa o `out` do layout
      return call(api.giveBack(c.id), { id: c.id });
    },
  };
}
