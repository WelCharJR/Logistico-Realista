import { useEffect, useMemo, useRef, useState } from "react";
import { layoutOf, migrateV1, withLayout } from "../domain/factory/factory.js";
import { restoreSiteChecked, updateBuilding } from "../domain/factory/site.js";
import { hangarsOf, isHangar } from "../domain/factory/buildingTypes.js";
import { layoutFitsHall } from "../domain/rooms/roomPlacement.js";
import { hangarParam, parseHangarParam, withoutHangarParam } from "../domain/search/searchFactory.js";
import { loadFactory, saveFactory, STORAGE_WARN_CHARS } from "./factoryStorage.js";
import { rememberHangar, startHangar } from "../domain/ui/lastHangar.js";
import { emptyHistory, record as recordHistory, redo as redoHistory, undo as undoHistory } from "../domain/history/history.js";
import { guardedUpdate } from "./cloud/readOnly.js";

const READ_ONLY_NOTICE = "Só visualização: entre com um e-mail de editor para mudar a fábrica.";

const FULL_NOTICE = "Não foi possível salvar: o armazenamento do navegador está cheio. Exporte um backup.";
const UNSAVABLE_NOTICE = "Não foi possível salvar neste navegador. Exporte um backup.";
let warnedUnsavable = false; // aviso de "não consegue salvar" no máximo uma vez por sessão
const droppedNotice = (n) => `${n} item(ns) do pátio com dados inválidos foram ignorados.`;
let warnedDropped = false; // aviso de "prédios ignorados" no máximo uma vez por sessão
let warnedNearlyFull = false; // aviso de "quase cheio" no máximo uma vez por sessão

// Com os dados do site bloqueados, até ler `localStorage` lança erro: devolve null nesse caso.
const safeStorage = () => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

// Fábrica (lista de prédios), hangar ativo e modo da tela: estado, desfazer/refazer e gravação.
// Telas do hangar só enxergam `layout` (o hangar ativo); `factory` é a base com esse layout aplicado.
// Históricos: um por hangar (Map por id, só mudanças feitas dentro dele) e um do pátio (cascas:
// posição, giro, nome, tamanho, portões, docas, criar e apagar). Ctrl+Z usa o do modo atual.
// devData (?data=worst|empty|one|many|factory, só em desenvolvimento) entra no lugar da fábrica salva e nunca é gravado.
// readOnly (nuvem sem login de editor): nenhuma mudança local passa (layout, pátio, backup).
export function useLayoutStore({ devData, setNotice, readOnly = false }) {
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const droppedRef = useRef(0);
  const [base, setBase] = useState(() => {
    if (devData) return devData.factory || migrateV1(devData.layout);
    const loaded = loadFactory(safeStorage());
    droppedRef.current = loaded.dropped;
    return loaded.factory;
  });
  // Link direto (?hangar=H-02, sem diferenciar maiúsculas): abre direto nesse hangar, sem voo.
  // Código que não existe: abre o pátio com um aviso.
  const [link] = useState(() => {
    const search = typeof location === "undefined" ? "" : location.search;
    return { asked: hangarParam(search).slice(0, 12), id: parseHangarParam(search, base) };
  });
  useEffect(() => {
    if (droppedRef.current > 0 && !warnedDropped) {
      warnedDropped = true;
      setNotice(droppedNotice(droppedRef.current));
    }
    if (link.asked && !link.id) setNotice(`Hangar ${link.asked} não encontrado.`);
    // o link já foi usado: recarregar a página não reabre o hangar nem repete o aviso
    if (link.asked && typeof history !== "undefined") history.replaceState(history.state, "", location.pathname + withoutHangarParam(location.search) + location.hash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Ao abrir: o hangar do link; sem link, pátio se houver mais de um prédio (de qualquer tipo); com
  // um só, direto no hangar. O hangar ativo é sempre um hangar (o primeiro, sem link).
  // Sem link, começa no último hangar em que a pessoa estava (lastHangar), se ainda existe.
  const [start] = useState(() => link.id || (link.asked || devData ? null : startHangar(safeStorage(), base)));
  const [mode, setMode] = useState(() => (start ? "hangar" : link.asked || base.buildings.length > 1 ? "site" : "hangar"));
  const [activeId, setActiveId] = useState(() => start || hangarsOf(base)[0].id);
  const [layout, setLayout] = useState(() => (start ? layoutOf(base.buildings.find((b) => b.id === start)) : devData?.layout || layoutOf(hangarsOf(base)[0])));
  useEffect(() => {
    if (mode === "hangar" && !devData) rememberHangar(safeStorage(), activeId);
  }, [mode, activeId]); // eslint-disable-line react-hooks/exhaustive-deps
  const factory = useMemo(() => withLayout(base, activeId, layout), [base, activeId, layout]);
  const factoryNowRef = useRef(factory);
  factoryNowRef.current = factory;
  const layoutNowRef = useRef(layout);
  layoutNowRef.current = layout;
  const activeNowRef = useRef(activeId); // para quem guarda a função de um render antigo (baixa do carrinho)
  activeNowRef.current = activeId;

  // ---------- histórico de cada hangar ----------
  // Toda mudança do layout entra no histórico do hangar ativo (mudanças seguidas e rápidas viram um
  // passo só). Trocar de hangar ou receber uma mudança do pátio carrega o layout sem registrar.
  const historiesRef = useRef(new Map());
  const historyOf = (id) => historiesRef.current.get(id) || emptyHistory();
  const [, bumpHistory] = useState(0);
  const prevLayoutRef = useRef(layout);
  const skipLayoutRef = useRef(null);
  const loadLayout = (next) => {
    skipLayoutRef.current = next;
    setLayout(next);
  };
  useEffect(() => {
    const prev = prevLayoutRef.current;
    prevLayoutRef.current = layout;
    if (prev === layout) return;
    if (skipLayoutRef.current === layout) {
      skipLayoutRef.current = null;
      return;
    }
    historiesRef.current.set(activeId, recordHistory(historyOf(activeId), prev, Date.now()));
    bumpHistory((n) => n + 1);
  }, [layout]); // eslint-disable-line react-hooks/exhaustive-deps

  const stepHangarHistory = (direction) => {
    const now = layoutNowRef.current;
    const result = (direction < 0 ? undoHistory : redoHistory)(historyOf(activeId), now);
    if (!result) return setNotice(direction < 0 ? "Nada para desfazer." : "Nada para refazer.");
    // tamanho, portões e docas são passos do pátio: o desfazer do hangar não mexe neles
    const restored = { ...result.layout, hall: now.hall, gates: now.gates, docks: now.docks };
    // o tamanho e a altura (8 m para o andar de cima) são do pátio: o passo tem de caber neles
    if (!layoutFitsHall(restored, now.hall)) return setNotice("Não dá para desfazer: o hangar ficou menor ou mais baixo que esse passo. Aumente-o no pátio antes.");
    historiesRef.current.set(activeId, result.history);
    loadLayout(restored);
    bumpHistory((n) => n + 1);
    setNotice(direction < 0 ? "Desfeito (Ctrl+Y refaz)." : "Refeito.");
  };

  // ---------- pátio ----------
  const siteHistoryRef = useRef(emptyHistory());
  // Troca a fábrica inteira e recarrega o layout ativo dela (portões, docas e tamanho novos não
  // são sobrescritos pelo layout antigo). Prédio apagado perde o histórico do hangar.
  const commitSite = (next) => {
    for (const b of factoryNowRef.current.buildings) {
      const n = next.buildings.find((o) => o.id === b.id);
      if (!n) historiesRef.current.delete(b.id);
    }
    const active = next.buildings.find((b) => b.id === activeId && isHangar(b)) || hangarsOf(next)[0];
    setBase(next);
    setActiveId(active.id);
    loadLayout(layoutOf(active));
    factoryNowRef.current = next; // as ações do pátio calculam a partir da fábrica do render (atualizada no próximo render)
    bumpHistory((n) => n + 1);
  };
  const applySite = (next) => {
    if (readOnlyRef.current) return setNotice(READ_ONLY_NOTICE);
    siteHistoryRef.current = recordHistory(siteHistoryRef.current, factoryNowRef.current, Date.now());
    commitSite(next);
  };
  const stepSiteHistory = (direction) => {
    const now = factoryNowRef.current;
    const result = (direction < 0 ? undoHistory : redoHistory)(siteHistoryRef.current, now);
    if (!result) return setNotice(direction < 0 ? "Nada para desfazer." : "Nada para refazer.");
    // a foto antiga pode não caber mais (ex.: um hangar cresceu depois): recusa sem mexer no histórico
    const restored = restoreSiteChecked(result.layout, now);
    if (!restored) return setNotice("Não cabe aqui: precisa de 6 m livres em volta.");
    siteHistoryRef.current = result.history;
    commitSite(restored);
    setNotice(direction < 0 ? "Desfeito (Ctrl+Y refaz)." : "Refeito.");
  };

  // Tamanho do hangar ativo (card dentro do hangar): é um passo do pátio, como no card do pátio.
  const resizeActive = (size) => {
    if (readOnlyRef.current) return false;
    const next = updateBuilding(factoryNowRef.current, activeId, size);
    if (!next) return false;
    applySite(next);
    return true;
  };

  // Entrar num hangar: grava o layout atual na fábrica e carrega o do prédio escolhido.
  // show: false carrega sem trocar de tela (o voo de entrada monta o hangar escondido antes).
  const openHangar = (id, { show = true } = {}) => {
    const f = factoryNowRef.current;
    const b = f.buildings.find((o) => o.id === id);
    if (!b || !isHangar(b)) return; // prédio sem conteúdo: não há o que abrir
    setBase(f);
    setActiveId(id);
    loadLayout(layoutOf(b));
    if (show) setMode("hangar");
  };
  // Backup restaurado: fábrica nova, históricos zerados (não dá para desfazer a restauração).
  const replaceFactory = (next) => {
    if (readOnlyRef.current) return setNotice(READ_ONLY_NOTICE);
    historiesRef.current.clear();
    siteHistoryRef.current = emptyHistory();
    setBase(next);
    const first = hangarsOf(next)[0];
    setActiveId(first.id);
    loadLayout(layoutOf(first));
    bumpHistory((n) => n + 1);
  };
  // Mudança vinda da nuvem (outra pessoa): troca a fábrica sem entrar no histórico; o desfazer do
  // prédio que mudou é zerado, senão o Ctrl+Z voltaria por cima da mudança do outro. O do pátio
  // zera em qualquer mudança: o passo do pátio guarda a lista de prédios inteira e o Ctrl+Z
  // apagaria um prédio novo do outro (ou traria de volta um que ele apagou).
  // Se for o hangar aberto, recarrega o layout dele; se ele sumiu, abre o primeiro hangar.
  const applyRemote = (next, changedId = null) => {
    if (changedId) siteHistoryRef.current = emptyHistory();
    for (const b of factoryNowRef.current.buildings) if (b.id === changedId || changedId === "*" || !next.buildings.some((o) => o.id === b.id)) historiesRef.current.delete(b.id);
    const active = next.buildings.find((b) => b.id === activeId && isHangar(b)) || hangarsOf(next)[0];
    setBase(next);
    if (active.id !== activeId || changedId === active.id || changedId === "*") {
      setActiveId(active.id);
      loadLayout(layoutOf(active));
    }
    factoryNowRef.current = withLayout(next, active.id, active.id === activeId && changedId !== active.id && changedId !== "*" ? layoutNowRef.current : layoutOf(active));
    bumpHistory((n) => n + 1);
  };
  const stepHistory = (direction) => (readOnlyRef.current ? setNotice(READ_ONLY_NOTICE) : (mode === "site" ? stepSiteHistory : stepHangarHistory)(direction));
  const current = mode === "site" ? siteHistoryRef.current : historyOf(activeId);

  // Salva no navegador com um pequeno atraso: digitando, grava uma vez quando você para, e não a
  // cada letra (com muitos kanbans a fábrica inteira pesa para gravar). Fechar a página grava na hora.
  const persist = (f) => {
    const result = saveFactory(f, safeStorage());
    if (!result.ok) {
      if (result.error === "quota") setNotice(FULL_NOTICE);
      else if (result.error === "unknown" && !warnedUnsavable) {
        warnedUnsavable = true;
        setNotice(UNSAVABLE_NOTICE);
      }
      return;
    }
    if (result.chars >= STORAGE_WARN_CHARS && !warnedNearlyFull) {
      warnedNearlyFull = true;
      const mb = (result.chars / 1_000_000).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      setNotice(`O armazenamento do navegador está quase cheio (${mb} MB de cerca de 5 MB). Exporte um backup.`);
    }
  };
  useEffect(() => {
    if (devData) return; // dados de teste nunca sobrescrevem a fábrica salva
    const save = () => persist(factory);
    const timer = setTimeout(save, 400);
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [factory]); // eslint-disable-line react-hooks/exhaustive-deps
  // saindo da tela (ex.: trocar de projeto no portfólio): grava o que ainda estava esperando
  useEffect(
    () => () => {
      if (!devData) persist(factoryNowRef.current);
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // o layout que as telas mudam passa pela trava do só ver (o carregamento interno não)
  // (mesma função em todo render: há efeitos que dependem de setLayout)
  const guardedRef = useRef((next) => setLayout((prev) => guardedUpdate(readOnlyRef.current, prev, next)));
  const setLayoutGuarded = guardedRef.current;
  // Muda vários hangares de uma vez sem passar pelo histórico (baixa do carrinho): o aberto pelo
  // layout da tela; os outros direto na fábrica guardada, sempre a partir do estado mais novo.
  // O hangar aberto vem dos refs: a função pode ter sido guardada antes de a pessoa trocar de hangar.
  const updateBuildings = (fns) => {
    if (readOnlyRef.current) return;
    const open = activeNowRef.current;
    const own = fns.get(open);
    if (own) {
      loadLayout(own(layoutNowRef.current));
      // o histórico guarda fotos inteiras: um Ctrl+Z voltaria a uma foto sem a baixa e a desfaria calado
      historiesRef.current.delete(open);
      bumpHistory((n) => n + 1);
    }
    const others = [...fns].filter(([id]) => id !== open);
    if (others.length)
      setBase((prev) => others.reduce((f, [id, fn]) => {
        const b = f.buildings.find((x) => x.id === id);
        return b ? withLayout(f, id, fn(layoutOf(b))) : f;
      }, prev));
  };
  return {
    layout,
    setLayout: setLayoutGuarded,
    layoutNowRef,
    stepHistory,
    canUndo: current.past.length > 0,
    canRedo: current.future.length > 0,
    factory,
    activeId,
    openHangar,
    mode,
    setMode,
    applySite,
    stepSiteHistory,
    siteHistory: siteHistoryRef.current,
    resizeActive,
    replaceFactory,
    applyRemote,
    updateBuildings,
  };
}
