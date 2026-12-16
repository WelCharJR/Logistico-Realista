import { useEffect, useMemo, useState } from "react";
import { cloudOpen } from "../cloud/editState.js";
import { closingFromRow, closingRow } from "../../domain/tools/shiftClose.js";
import { createClosingApi } from "./closingApi.js";

const OFFLINE = "Não foi possível fechar o turno (sem conexão?).";
const DENIED = "Sem permissão para fechar o turno.";

// Fechamentos de turno do hangar aberto: os últimos (tempo real) e fechar agora. Só na nuvem e com a
// tabela criada; fora disso status "off" e o botão não aparece.
export function useShiftClosings({ client, state, onCloud, activeId, setNotice }) {
  const api = useMemo(() => (onCloud && client && cloudOpen(state) ? createClosingApi(client) : null), [onCloud, client, state]);
  const [list, setList] = useState([]);
  const [status, setStatus] = useState("off"); // off | loading | ready
  useEffect(() => {
    setList([]);
    if (!api || !activeId) return setStatus("off"), undefined;
    setStatus("loading");
    let alive = true;
    let stop = () => {};
    const add = (row) => row.building_id === activeId && setList((l) => (l.some((c) => c.id === row.id) ? l : [closingFromRow(row), ...l].slice(0, 10)));
    api.list(activeId).then(
      (rows) => {
        if (!alive) return;
        if (rows === null) return setStatus("off");
        setList(rows.map(closingFromRow));
        setStatus("ready");
        stop = api.subscribe(add);
      },
      () => alive && setStatus("off"),
    );
    return () => ((alive = false), stop());
  }, [api, activeId]);
  return {
    status,
    list,
    // groups = fodByArea(...) na hora de confirmar (a foto do que estava fora)
    close: async ({ groups, note, buildingName }) => {
      if (status !== "ready") return false;
      try {
        const res = await api.close(closingRow({ buildingId: activeId, buildingName, groups, note }));
        if (res.denied) return setNotice(DENIED), false;
        setList((l) => [closingFromRow(res.row), ...l.filter((c) => c.id !== res.row.id)].slice(0, 10));
        return true;
      } catch {
        setNotice(OFFLINE);
        return false;
      }
    },
  };
}
