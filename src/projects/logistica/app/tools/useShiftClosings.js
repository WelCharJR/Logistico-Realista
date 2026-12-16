import { useCallback, useEffect, useMemo, useState } from "react";
import { cloudOpen } from "../cloud/editState.js";
import { closingFromRow, closingRow } from "../../domain/tools/shiftClose.js";
import { createClosingApi } from "./closingApi.js";

const OFFLINE = "Não foi possível fechar o turno (sem conexão?).";
const DENIED = "Sem permissão para fechar o turno.";
const INVALID = "O fechamento ficou grande demais para salvar (lista ou observação longa demais).";
const KEEP = 10;

// Fechamentos de turno do hangar aberto: os últimos (tempo real; relê ao reconectar) e fechar agora.
// Só na nuvem e com a tabela criada; sem ela, status "off" e o botão não aparece. Sem conexão na
// leitura: "error" (o botão continua; a lista volta quando o canal reconectar).
export function useShiftClosings({ client, state, onCloud, activeId, setNotice }) {
  const api = useMemo(() => (onCloud && client && cloudOpen(state) ? createClosingApi(client) : null), [onCloud, client, state]);
  const [list, setList] = useState([]);
  const [status, setStatus] = useState("off"); // off | loading | error | ready
  const load = useCallback(
    (alive = () => true) =>
      api.list(activeId).then(
        (rows) => {
          if (!alive()) return rows;
          if (rows === null) return setStatus("off"), rows;
          setList(rows.map(closingFromRow));
          setStatus("ready");
          return rows;
        },
        () => (alive() && setStatus((s) => (s === "ready" ? s : "error")), undefined),
      ),
    [api, activeId],
  );
  useEffect(() => {
    setList([]);
    if (!api || !activeId) return setStatus("off"), undefined;
    setStatus("loading");
    let alive = true;
    const isAlive = () => alive;
    const add = (row) => alive && row.building_id === activeId && setList((l) => (l.some((c) => c.id === row.id) ? l : [closingFromRow(row), ...l].slice(0, KEEP)));
    // assina logo (nada se perde entre ler e assinar); ao (re)conectar, relê
    let stop = () => {};
    load(isAlive).then((rows) => {
      if (alive && rows !== null) stop = api.subscribe(add, () => load(isAlive));
    });
    return () => ((alive = false), stop());
  }, [api, activeId, load]);
  return {
    status,
    list,
    // groups = fodByArea(...) na hora de confirmar (a foto do que estava fora)
    close: async ({ groups, note, buildingName }) => {
      if (status !== "ready" && status !== "error") return false;
      const buildingId = activeId;
      try {
        const res = await api.close(closingRow({ buildingId, buildingName, groups, note }));
        if (res.denied) return setNotice(DENIED), false;
        if (res.invalid) return setNotice(INVALID), false;
        if (res.row.building_id === buildingId) setList((l) => [closingFromRow(res.row), ...l.filter((c) => c.id !== res.row.id)].slice(0, KEEP));
        return true;
      } catch {
        setNotice(OFFLINE);
        return false;
      }
    },
  };
}
