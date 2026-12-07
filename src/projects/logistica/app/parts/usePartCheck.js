import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { partSpec } from "../../domain/parts/partSpec.js";
import {
  UPLOAD_ERRORS,
  choosePartSource,
  describeLoadError,
  findEntry,
  loadCachedModels,
  retryAfterLoadError,
  saveCachedModels,
  validateUpload,
} from "../../domain/parts/partSource.js";
import { buildPart } from "../../scene/parts/partGeometry.js";
import { loadPartModel } from "../../scene/parts/loadPartModel.js";
import { partModelsApi } from "./partModelsApi.js";

// Estado da janela "Conferir peça": qual código está aberto, de onde vem a peça (cadastrada >
// norma > nenhuma) e o cadastro de modelos (só editores). A lista de modelos guardada no aparelho
// vale na hora; com internet, a nuvem atualiza.
const storage = () => (typeof localStorage === "undefined" ? null : localStorage);
const online = () => (typeof navigator === "undefined" ? true : navigator.onLine !== false);

export function usePartCheck({ client, canEdit }) {
  const api = useMemo(() => (client ? partModelsApi(client) : null), [client]);
  const [entries, setEntries] = useState(() => loadCachedModels(storage()));
  const [state, setState] = useState(null);
  const token = useRef(0);

  const refresh = useCallback(async () => {
    if (!api) return;
    try {
      const list = await api.list();
      setEntries(list);
      saveCachedModels(storage(), list);
    } catch {
      /* sem internet: segue com a lista guardada */
    }
  }, [api]);

  useEffect(() => {
    refresh();
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [refresh]);

  const showNorm = useCallback((code, name, extra = {}) => {
    const spec = partSpec(code);
    setState({ code, name, source: "norm", status: "ok", spec, group: buildPart(spec), ...extra });
  }, []);

  const open = useCallback(
    async (code, name = "", list = entries, retried = false) => {
      const id = ++token.current;
      const pick = choosePartSource(code, list);
      if (pick.source === "norm") return showNorm(code, name);
      if (pick.source === "none") return setState({ code, name, source: "none", status: pick.reason, label: pick.label });
      const normOk = partSpec(code).status === "ok";
      setState({ code, name, source: "upload", status: "loading", entry: pick.entry, normOk });
      try {
        const { group, size } = await loadPartModel(api ? api.publicUrl(pick.entry.path) : "", pick.entry);
        if (id !== token.current) return;
        setState({ code, name, source: "upload", status: "ok", entry: pick.entry, normOk, group, size });
      } catch (err) {
        if (id !== token.current) return;
        const status = describeLoadError(err, online());
        if (api && retryAfterLoadError(status, online(), retried)) {
          try {
            const fresh = await api.list();
            setEntries(fresh);
            saveCachedModels(storage(), fresh);
            if (id === token.current) return open(code, name, fresh, true);
            return;
          } catch {
            /* segue com o aviso */
          }
        }
        if (id !== token.current) return;
        setState({ code, name, source: "upload", status, entry: pick.entry, normOk });
      }
    },
    [api, entries, showNorm],
  );

  const close = useCallback(() => {
    token.current++;
    setState(null);
  }, []);

  const usedBytes = entries.reduce((sum, e) => sum + (e.size_bytes || 0), 0);

  const upload = useCallback(
    async (file, meta) => {
      if (!api || !canEdit || !state) return { error: "Só editores podem cadastrar modelos." };
      const replaced = findEntry(state.code, entries)?.size_bytes ?? 0;
      const problem = validateUpload(file, usedBytes - replaced);
      if (problem) return { error: UPLOAD_ERRORS[problem] };
      try {
        const entry = await api.upload(file, { code: state.code, ...meta });
        const list = [...entries.filter((e) => e.code !== entry.code), entry];
        setEntries(list);
        saveCachedModels(storage(), list);
        await open(state.code, state.name, list);
        return { ok: true };
      } catch (err) {
        return { error: online() ? `Não foi possível enviar: ${err.message}` : "Sem internet: tente enviar de novo quando voltar." };
      }
    },
    [api, canEdit, entries, open, state, usedBytes],
  );

  const remove = useCallback(async () => {
    if (!api || !canEdit || !state) return { error: "Só editores podem apagar modelos." };
    try {
      await api.remove(state.code);
      const list = entries.filter((e) => e.code !== findEntry(state.code, entries)?.code);
      setEntries(list);
      saveCachedModels(storage(), list);
      await open(state.code, state.name, list);
      return { ok: true };
    } catch (err) {
      return { error: `Não foi possível apagar: ${err.message}` };
    }
  }, [api, canEdit, entries, open, state]);

  return {
    open,
    close,
    state: state && { ...state, showNorm: () => showNorm(state.code, state.name, { fromNormButton: true }) },
    canEdit: Boolean(api && canEdit),
    usedBytes,
    upload,
    remove,
  };
}
