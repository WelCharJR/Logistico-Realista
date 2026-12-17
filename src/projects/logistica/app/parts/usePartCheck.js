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
  staleModelUrls,
  validateUpload,
} from "../../domain/parts/partSource.js";
import { buildPart } from "../../scene/parts/partGeometry.js";
import { loadPartModel } from "../../scene/parts/loadPartModel.js";
import { loadRivetModels, rivetModelsReady } from "../../scene/parts/rivetModels.js";
import { partModelsApi } from "./partModelsApi.js";
import { closedNow } from "../cloud/editState.js";

// Estado da janela "Conferir peça": qual código está aberto, de onde vem a peça (cadastrada >
// norma > nenhuma) e o cadastro de modelos (só editores). A lista de modelos guardada no aparelho
// vale na hora; com internet, a nuvem atualiza.
const storage = () => (typeof localStorage === "undefined" ? null : localStorage);
const online = () => (typeof navigator === "undefined" ? true : navigator.onLine !== false);

// Apaga do aparelho os arquivos de modelos trocados ou apagados (cada um tem até 5 MB).
async function pruneModelCache(entries) {
  try {
    const cache = await caches.open("logistico-models");
    const urls = (await cache.keys()).map((r) => r.url);
    await Promise.all(staleModelUrls(urls, entries).map((u) => cache.delete(u)));
  } catch {
    /* sem Cache Storage: nada a limpar */
  }
}

export function usePartCheck({ client, canEdit, signedIn }) {
  const api = useMemo(() => (client ? partModelsApi(client) : null), [client]);
  // Sem nuvem (dados de teste) não há de onde baixar: a lista guardada não vale.
  const [entries, setEntries] = useState(() => (client ? loadCachedModels(storage()) : []));
  const [state, setState] = useState(null);
  const token = useRef(0);
  const closes = useRef(0); // fechou a janela durante um envio/apagar: não reabre no fim

  // saiu da conta: a lista de modelos (com os códigos de peça) sai do aparelho
  const wasSignedIn = useRef(signedIn);
  useEffect(() => {
    const closed = closedNow(wasSignedIn.current, signedIn);
    wasSignedIn.current = signedIn;
    if (!closed) return;
    setEntries([]);
    saveCachedModels(storage(), []);
  }, [signedIn]);

  const refresh = useCallback(async () => {
    if (!api || !signedIn) return; // a lista de modelos só é lida por quem entrou
    try {
      const list = await api.list();
      setEntries(list);
      saveCachedModels(storage(), list);
      pruneModelCache(list);
    } catch {
      /* sem internet: segue com a lista guardada */
    }
  }, [api, signedIn]);

  useEffect(() => {
    refresh();
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [refresh]);

  // rebites esperam os moldes do Sculta (baixados uma vez; sem eles, o desenho simples)
  const showNorm = useCallback(async (code, name, extra = {}) => {
    const spec = partSpec(code);
    if ((spec.kind === "rivet" || spec.kind === "blindRivet") && !rivetModelsReady()) {
      const id = token.current;
      setState({ code, name, source: "norm", status: "loading", spec, ...extra }); // não deixa a peça anterior na tela
      await loadRivetModels();
      if (id !== token.current) return;
    }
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
    closes.current++;
    setState(null);
  }, []);

  const usedBytes = entries.reduce((sum, e) => sum + (e.size_bytes || 0), 0);

  const upload = useCallback(
    async (file, meta) => {
      if (!api || !canEdit || !state) return { error: "Só editores podem cadastrar modelos." };
      const replaced = findEntry(state.code, entries)?.size_bytes ?? 0;
      const real = await api.usage().catch(() => 0); // conta também arquivos que sobraram no depósito
      const problem = validateUpload(file, Math.max(usedBytes, real) - replaced);
      if (problem) return { error: UPLOAD_ERRORS[problem] };
      const c = closes.current;
      try {
        const { warning, ...entry } = await api.upload(file, { code: state.code, ...meta });
        const list = [...entries.filter((e) => e.code !== entry.code), entry];
        setEntries(list);
        saveCachedModels(storage(), list);
        if (closes.current === c) await open(state.code, state.name, list);
        return { ok: true, warning };
      } catch (err) {
        return { error: online() ? `Não foi possível enviar: ${err.message}` : "Sem internet: tente enviar de novo quando voltar." };
      }
    },
    [api, canEdit, entries, open, state, usedBytes],
  );

  const remove = useCallback(async () => {
    if (!api || !canEdit || !state) return { error: "Só editores podem apagar modelos." };
    const c = closes.current;
    const finish = async () => {
      const list = entries.filter((e) => e.code !== findEntry(state.code, entries)?.code);
      setEntries(list);
      saveCachedModels(storage(), list);
      if (closes.current === c) await open(state.code, state.name, list);
    };
    try {
      await api.remove(state.code);
      await finish();
      return { ok: true };
    } catch (err) {
      if (!err.orphan) return { error: online() ? `Não foi possível apagar: ${err.message}` : "Sem internet: tente apagar de novo quando voltar." };
      await finish(); // o cadastro saiu; só o arquivo ficou
      return { ok: true, warning: `Modelo apagado, mas ${err.message}.` };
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
