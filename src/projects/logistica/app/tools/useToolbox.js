import { useEffect, useMemo, useRef, useState } from "react";
import { useCheckouts } from "../../ui/tools/checkoutContext.js";
import { askChoice } from "../../ui/common/dialogs.js";
import { askBadges } from "../../ui/tools/askBadges.js";
import { badgeUse, borrowedOf } from "../../domain/tools/badges.js";
import { BOX_DRAWERS, blockedReason, boxItems, boxSummary, findTool, packTrays, pruneDraft, refKey, suggestedArea, toggleDraft, trayToShow } from "../../domain/tools/toolbox.js";
import { takeProblem, toolKey } from "../../domain/tools/checkouts.js";
import { loadDraft, saveDraft } from "./draftStore.js";

const WHO_KEY = "logistico:caixa:quem"; // app local: o último nome digitado
const SEAL_MS = 900; // a gaveta fecha, as travas batem (500 ms) e fica um instante antes de a caixa sair
const NO_OPEN = new Map();
const NO_ITEMS = [];
const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const without = (set, keys) => new Set([...set].filter((k) => !keys.has(k)));
const only = (set, keys) => ([...set].every((k) => keys.has(k)) ? set : new Set([...set].filter((k) => keys.has(k))));

// Caixa de ferramentas do hangar aberto: as separadas (neste aparelho), o que está comigo (lido das
// retiradas) e as ações. Regras em domain/tools/toolbox.js.
//   view: "fechada" | "faixa" (celular: a câmera fica no gaveteiro) | "aberta" (celular: perto da caixa)
//   mode: "pegar" | "devolver"
//   loaded: a fábrica da nuvem já está na tela (antes disso nenhuma separada sai por "não existe mais")
export function useToolbox({ layout, buildingId, viewOnly, setNotice, loaded = true }) {
  const co = useCheckouts();
  const local = co?.mode === "local";
  const uid = local ? "local" : co?.uid || null;
  const [who, setWhoState] = useState(() => storage()?.getItem(WHO_KEY) || "");
  const [draft, setDraftState] = useState(() => loadDraft(storage(), uid, buildingId));
  const [view, setView] = useState("fechada");
  const [wanted, setWanted] = useState("pegar");
  const [checked, setChecked] = useState(() => new Set());
  const [returning, setReturning] = useState(() => new Set()); // devolução a caminho do servidor
  const returningRef = useRef(returning);
  const gaveRef = useRef(false); // houve devolução daqui: sem mais nada comigo, a caixa fecha
  const [latched, setLatched] = useState(true); // gavetas fechadas e travas batidas
  const [tray, setTray] = useState(0);
  const [areaChoice, setAreaChoice] = useState(undefined); // undefined: a sugerida
  const [shake, setShake] = useState(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const askingRef = useRef(false); // a pergunta da chapinha está na tela
  const sealRef = useRef(null);
  const sendingRef = useRef(new Set()); // indo no lote agora: o lote avisa delas, e não saem da caixa
  const draftRef = useRef(draft); // a lista de agora, também depois de um await ou com a tela já fechada

  // outra conta no mesmo aparelho (ou o controle passou de local para nuvem): a lista dela
  const ownerRef = useRef(uid);
  useEffect(() => {
    if (ownerRef.current === uid) return;
    ownerRef.current = uid;
    setDraftState((draftRef.current = loadDraft(storage(), uid, buildingId)));
  }, [uid, buildingId]);
  // grava na hora (e não quando o React desenhar): ao trocar de hangar a tela sai logo em seguida
  const setDraft = (fn) => {
    const next = fn(draftRef.current);
    if (next === draftRef.current) return;
    draftRef.current = next;
    saveDraft(storage(), uid, buildingId, next);
    setDraftState(next);
    if (!next.length) setAreaChoice(undefined); // outra leva: volta a área sugerida
  };

  const open = co ? co.open(buildingId, layout) : NO_OPEN;
  const me = useMemo(() => ({ uid, who }), [uid, who]);
  const items = useMemo(() => boxItems({ layout, open, me, draft, checked, returning }), [layout, open, me, draft, checked, returning]);
  const spotsRef = useRef(new Map());
  const keys = items.map((i) => i.key).join(",");
  const spots = useMemo(() => (spotsRef.current = packTrays(items, spotsRef.current, tray)), [keys]); // eslint-disable-line react-hooks/exhaustive-deps
  const trays = Math.max(BOX_DRAWERS, ...[...spots.values()].map((s) => s.tray + 1));
  const mineCount = items.filter((i) => i.state !== "separada").length;
  const mode = wanted === "devolver" && mineCount ? "devolver" : "pegar"; // devolveu tudo: volta a pegar
  const modeRef = useRef(mode); // o modo de agora, depois de um await
  modeRef.current = mode;
  const waiting = !co || co.mode === "wait";
  const needName = local && !who.trim();
  const draftCount = items.length - mineCount;
  const use = waiting ? null : badgeUse(co.mine(me, buildingId, layout), draftCount);
  const badges = useMemo(() => use, [use?.own, use?.used, use?.over]); // eslint-disable-line react-hooks/exhaustive-deps
  const badgesRef = useRef(badges); // a conta de agora, depois de um await
  badgesRef.current = badges;
  const summary = boxSummary({ items, mode, waiting, busy, needName, badges });
  const suggested = suggestedArea(layout, draft);
  const areas = layout.areas || [];
  const area = areaChoice === undefined ? suggested : areas.find((a) => a.id === areaChoice) || null;

  // chegou uma ferramenta: abre a gaveta dela; saíram as da gaveta aberta: vai para outra
  const seenRef = useRef(null);
  useEffect(() => {
    const seen = seenRef.current;
    const fresh = seen ? items.filter((i) => !seen.has(i.key)).at(-1) : null;
    seenRef.current = new Set(items.map((i) => i.key));
    setTray((t) => trayToShow(spots, t, fresh?.key));
  }, [keys]); // eslint-disable-line react-hooks/exhaustive-deps

  // separadas que alguém levou, venceram ou foram apagadas saem, com aviso (sem a lista, nada muda)
  useEffect(() => {
    if (waiting || !draft.length) return;
    const r = pruneDraft(draft, { layout, buildingId, open, me, now: co.now, loaded });
    if (r.draft === draft) return;
    setDraft(() => r.draft);
    const told = r.dropped.filter((d) => !sendingRef.current.has(refKey(d.ref))).map((d) => d.text);
    if (told.length) setNotice(told.join(" "));
  }, [draft, layout, open, me, waiting, loaded, co?.now]); // eslint-disable-line react-hooks/exhaustive-deps
  // devolvida por outro aparelho: a marca dela não fica esperando a próxima retirada
  const mineKeys = items.filter((i) => i.checkout).map((i) => i.key).join(",");
  useEffect(() => {
    const mine = new Set(items.filter((i) => i.checkout).map((i) => i.key));
    setChecked((old) => only(old, mine));
    if (mine.size) return;
    setWanted("pegar");
    if (gaveRef.current && !draftRef.current.length) seal();
    gaveRef.current = false;
  }, [mineKeys]); // eslint-disable-line react-hooks/exhaustive-deps

  const keepOpen = () => (clearTimeout(sealRef.current), setLatched(false));
  const close = () => {
    clearTimeout(sealRef.current);
    setView("fechada");
    setLatched(true);
    setWanted("pegar");
    setChecked(new Set());
  };
  const seal = () => {
    clearTimeout(sealRef.current);
    setLatched(true);
    sealRef.current = setTimeout(close, reduced() ? 0 : SEAL_MS);
  };
  useEffect(() => () => clearTimeout(sealRef.current), []);
  // no modo editar o toque na gaveta edita: a caixa fecha (as separadas ficam)
  useEffect(() => {
    if (!viewOnly) close();
  }, [viewOnly]);

  const run = async (fn) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      return await fn();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // Levar as separadas. Passou das 15 chapinhas: antes de gravar, pergunta de quem são as emprestadas.
  const take = async () => {
    const drafts = items.filter((i) => i.state === "separada");
    if (askingRef.current || busyRef.current || !drafts.length || waiting || needName) return false;
    if (!badges.over) return send(drafts);
    askingRef.current = true;
    const owners = await askBadges(borrowedOf(drafts, badges.over), co.names()).finally(() => (askingRef.current = false));
    const still = new Set(draftRef.current.map(refKey)); // alguém pode ter levado uma enquanto isso
    if (!owners) return false;
    const left = drafts.filter((i) => still.has(i.key));
    const lent = borrowedOf(left, badgesRef.current?.over ?? owners.size).map((i) => i.key); // sobrou chapinha própria? vai ela
    return send(left, new Map([...owners].filter(([key]) => lent.includes(key))));
  };
  const send = (sent, owners) =>
    run(async () => {
      if (!sent.length) return false;
      sendingRef.current = new Set(sent.map((i) => i.key));
      const results = await co.takeMany(buildingId, sent, area, who.trim(), owners).finally(() => (sendingRef.current = new Set()));
      const gone = new Set(sent.filter((_, n) => results[n].status === "ok" || results[n].status === "taken").map((i) => i.key));
      const done = results.every((r) => r.status === "ok");
      setAreaChoice(done ? undefined : area?.id || null); // a nova tentativa vai para a mesma área
      setDraft((d) => d.filter((r) => !gone.has(refKey(r))));
      if (draftRef.current.length || !done) return false; // faltou alguma (ou chegou outra no meio)
      seal();
      return true;
    });

  // As marcadas partem na hora para a gaveta e só pousam com o registro feito (toolboxView); enquanto
  // isso a caixa segue livre para marcar e devolver outras. A que não gravou volta, ainda marcada.
  const giveBack = async () => {
    const sent = items.filter((i) => i.state === "marcada" && !returningRef.current.has(i.key));
    if (!sent.length || waiting) return;
    keepOpen();
    const keys = new Set(sent.map((i) => i.key));
    setReturning((returningRef.current = new Set([...returningRef.current, ...keys])));
    setChecked((old) => without(old, keys));
    gaveRef.current = true;
    let results = [];
    try {
      results = await co.giveBackMany(buildingId, sent.map((i) => i.checkout));
    } finally {
      setReturning((returningRef.current = without(returningRef.current, keys)));
    }
    const failed = sent.filter((_, n) => results[n].status !== "ok" && results[n].status !== "returned").map((i) => i.key);
    if (failed.length && modeRef.current === "devolver") setChecked((old) => new Set([...old, ...failed]));
  };

  // ferramenta tocada na gaveta ou no quadro, com a caixa aberta
  const tap = (ref) => {
    keepOpen();
    if (mode === "devolver") return setNotice("Você está devolvendo: toque nas ferramentas dentro da caixa.");
    const key = refKey(ref);
    if (sendingRef.current.has(key)) return;
    if (items.some((i) => i.key === key && i.checkout)) return setNotice("Já está com você. Para devolver, use Devolver.");
    const tool = findTool(layout, ref);
    const problem = tool && !draft.some((r) => refKey(r) === key) ? takeProblem(tool, open, toolKey(buildingId, ref.cabinetId, ref.toolId), co?.now) : null;
    if (problem) {
      setShake((s) => ({ ref, n: (s?.n || 0) + 1 }));
      return setNotice(problem);
    }
    if (tool) setDraft((d) => toggleDraft(d, ref));
  };
  // ferramenta tocada dentro da caixa
  const tapInBox = (key) => {
    const item = items.find((i) => i.key === key);
    if (!item || busyRef.current) return;
    keepOpen();
    if (item.state === "separada") return setDraft((d) => toggleDraft(d, item.ref));
    if (returningRef.current.has(key)) return;
    if (mode !== "devolver") return setNotice("Já está com você. Para devolver, use Devolver.");
    setChecked((old) => (old.has(key) ? without(old, new Set([key])) : new Set([...old, key])));
  };
  const empty = () => setDraft((d) => (d.length ? [] : d));

  // sair do hangar com separadas: true = pode sair
  const guardLeave = async () => {
    if (!draft.length) return true;
    const blocked = blockedReason({ waiting, needName });
    const answer = await askChoice({
      title: draft.length === 1 ? "1 ferramenta ainda não registrada" : `${draft.length} ferramentas ainda não registradas`,
      body: (draft.length === 1 ? "Ela está separada na sua caixa, mas ninguém sabe que está com você." : "Elas estão separadas na sua caixa, mas ninguém sabe que estão com você.") + (blocked ? ` Agora não dá para levar. ${blocked}` : ""),
      options: [
        ...(blocked ? [] : [{ value: "levar", label: "Levar agora", tone: "primary" }]),
        { value: "esvaziar", label: "Esvaziar", tone: "ghost" },
        { value: "depois", label: "Continuar depois", tone: "ghost" },
      ],
    });
    if (answer === "levar") return (await take()) === true;
    if (answer === "esvaziar") empty();
    return answer !== null;
  };

  // troca de hangar ou volta ao pátio: go() só depois de resolver as separadas
  const leaving = (go) => {
    if (!draft.length) return close(), go();
    return guardLeave().then((ok) => ok && (close(), go()));
  };

  return {
    view, mode, items: viewOnly ? items : NO_ITEMS, spots, // editando, a gaveta mostra tudo
    tray: Math.min(tray, trays - 1), trays, setTray, latched, shake, summary, busy, badges,
    areas, areaId: area?.id || "", setAreaId: (id) => setAreaChoice(id || null),
    asksName: local, who, setWho: (name) => {
      setWhoState(name);
      try { storage()?.setItem(WHO_KEY, name); } catch { /* sem armazenamento */ }
    },
    available: viewOnly && Boolean(co),
    open: (next = "aberta") => {
      if (!viewOnly) return setNotice("Saia do modo editar para usar a caixa.");
      keepOpen();
      setView(next);
    },
    close,
    setMode: (m) => (keepOpen(), setChecked(new Set()), setWanted(m)),
    onTap: tapInBox, onDrawer: (i) => setTray((t) => (t === i ? -1 : i)), // na aberta: fecha, e as de baixo ficam à mostra; toques na caixa 3D (a cena recebe isto inteiro, no PC e no celular)
    tap, tapInBox, take, giveBack, empty, leaving,
  };
}
