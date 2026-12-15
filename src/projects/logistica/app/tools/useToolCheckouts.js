import { useCallback, useEffect, useMemo, useState } from "react";
import { cloudOpen } from "../cloud/editState.js";
import { checkIn, checkOut } from "../../domain/tools/cabinetEdits.js";
import { fromRow, openCheckouts, toolKey } from "../../domain/tools/checkouts.js";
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
  const [rows, setRows] = useState(null); // null: carregando ou sem tabela
  const [now, setNow] = useState(() => Date.now());
  const merge = useCallback((row) => setRows((list) => (list || []).some((r) => r.id === row.id) ? list.map((r) => (r.id === row.id ? row : r)) : [...(list || []), row]), []);
  const reload = useCallback(() => api?.list().then(setRows, () => setNotice(OFFLINE)), [api, setNotice]);
  useEffect(() => {
    setRows(null);
    if (!api) return undefined;
    reload();
    return api.subscribe(merge, reload);
  }, [api, reload, merge]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), MINUTE);
    return () => clearInterval(t);
  }, []);

  const cloud = Boolean(api && rows);
  const role = onCloud ? state : "local";
  const changeLayout = (buildingId, fn) => store.updateBuildings(new Map([[buildingId, fn]]));
  const answer = (res) => {
    if (res?.ok) return merge(res.row), true;
    if (res?.exists) setNotice("Outra pessoa acabou de retirar esta ferramenta.");
    else if (res?.changed) setNotice("Esta retirada já foi devolvida por outra pessoa.");
    else if (res?.denied) setNotice(DENIED);
    reload();
    return false;
  };
  const call = (p) => p.then(answer, () => (setNotice(OFFLINE), false));

  return {
    available: true,
    mode: cloud ? "cloud" : "local",
    role,
    uid: onCloud ? uid || null : "local",
    now,
    open: (buildingId, layout) => openCheckouts(layout, buildingId, cloud ? rows : []),
    // últimas retiradas da ferramenta (a mais nova primeiro), até 5
    history: (buildingId, cabinetId, toolId) => {
      const key = toolKey(buildingId, cabinetId, toolId);
      return (rows || []).map(fromRow).filter((c) => c.key === key).sort((a, b) => String(b.takenAt).localeCompare(String(a.takenAt))).slice(0, 5);
    },
    // area: área do hangar (ou null); who: só no modo sem nuvem ("Quem pegou?")
    take: async (buildingId, cabinet, tool, area, who = "") => {
      if (!cloud) return changeLayout(buildingId, (l) => checkOut(l, cabinet.id, tool.id, who, Date.now())), true;
      return call(api.take({ building_id: buildingId, cabinet_id: cabinet.id, tool_id: tool.id, tool_label: label(tool), area_id: area?.id || null, area_name: area ? areaTitle(area).slice(0, 120) : null }));
    },
    giveBack: async (c) => {
      if (c.legacy) return changeLayout(c.buildingId, (l) => checkIn(l, c.cabinetId, c.toolId)), true; // marcação antiga: limpa o `out` do layout
      return call(api.giveBack(c.id));
    },
  };
}
