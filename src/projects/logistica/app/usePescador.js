import { useEffect, useRef, useState } from "react";
import * as edits from "../domain/pescador/pescadorEdits.js";
import { askConfirm, askText } from "../ui/common/dialogs.js";

const WHY = { max: "O armário já tem o máximo de 20 caixas.", min: "O armário precisa de pelo menos uma caixa." };

// Armário pescador selecionado, caixa aberta e caixinha destacada, e as edições (caixas no topo,
// formato, caixinhas). selected é o id selecionado na tela. openCell({ pescadorId, boxId, cellId }):
// abre a caixa e destaca a caixinha (busca). Edições que apagam conteúdo perguntam antes.
export function usePescador({ layout, setLayout, viewOnly, selected, setSelected, setNotice }) {
  const [openBox, setOpenBox] = useState(null); // { pescadorId, boxId }
  const [cellId, setCellId] = useState(null);
  const pescador = (layout.pescadores || []).find((p) => p.id === selected) || null;

  // selecionou outra coisa, o armário sumiu (aqui ou pela nuvem) ou a caixa aberta foi tirada: fecha
  const boxGone = openBox && pescador && !pescador.boxes.some((b) => b.id === openBox.boxId);
  useEffect(() => {
    if (openBox && (!pescador || pescador.id !== openBox.pescadorId || boxGone)) {
      setOpenBox(null);
      setCellId(null);
    }
  }, [pescador?.id, boxGone]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = (pescadorId, boxId, cell = null) => {
    setSelected(pescadorId);
    setOpenBox({ pescadorId, boxId });
    setCellId(cell);
  };
  const close = () => {
    setOpenBox(null);
    setCellId(null);
  };
  // clique no 3D: na caixa aberta escolhe a caixinha; noutra caixa (o armário aberto mostra todas),
  // abre essa já com a caixinha clicada
  const onOpenBoxRef = useRef(null);
  onOpenBoxRef.current = (pescadorId, boxId, cell) => {
    if (openBox?.pescadorId === pescadorId && openBox.boxId === boxId) return cell && setCellId(cell);
    open(pescadorId, boxId, cell ?? null);
  };
  useEffect(() => {
    if (!openBox) return;
    const onKey = (e) => e.key === "Escape" && !e.target.closest?.("input, select, textarea") && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openBox]);

  const edit = (fn) => !viewOnly && pescador && setLayout((prev) => fn(prev, pescador.id));
  // pode apagar conteúdo: confere no layout atual, pergunta e só então grava
  const risky = async (run, boxId) => {
    if (viewOnly || !pescador) return;
    const r = run(layout, pescador.id);
    if (r.error) return setNotice(WHY[r.error]);
    if (r.lost && !(await askConfirm({ title: edits.lossQuestion(boxId, r.lost), confirm: "Apagar", danger: true }))) return;
    setLayout(() => r.layout);
  };

  return {
    pescador,
    openBox,
    cellId,
    setCellId,
    onOpenBoxRef,
    openCell: ({ pescadorId, boxId, cellId: c }) => open(pescadorId, boxId, c),
    openBoxById: (boxId) => pescador && open(pescador.id, boxId, null),
    closeBox: close,
    add: async () => {
      if (viewOnly) return;
      const name = await askText({ title: "Novo armário pescador", label: "Nome (vazio usa o nome genérico)", confirm: "Adicionar" });
      if (name === null) return;
      const r = edits.addPescador(layout, name);
      setLayout(() => r.layout);
      setSelected(r.id);
      setNotice("Armário pescador adicionado. Arraste-o para o local desejado.");
    },
    rename: (name) => edit((l, id) => edits.renamePescador(l, id, name)),
    rotate: (delta) => edit((l, id) => edits.rotatePescador(l, id, delta)),
    remove: async () => {
      if (!pescador || viewOnly || !(await askConfirm({ title: `Remover o armário ${pescador.id}?`, body: "Todas as caixas dele saem junto.", confirm: "Remover", danger: true }))) return;
      close();
      setSelected(null);
      setLayout((l) => edits.removePescador(l, pescador.id));
    },
    addBox: () => {
      if (viewOnly || !pescador) return;
      const r = edits.addBox(layout, pescador.id);
      if (r.error) return setNotice(WHY[r.error]);
      setLayout(() => r.layout);
    },
    removeTopBox: () => pescador && risky(edits.removeTopBox, String(pescador.boxes.length)),
    setFormat: (boxId, perSide) => risky((l, id) => edits.setBoxFormat(l, id, boxId, perSide), boxId),
    setCell: (boxId, cell, patch) => edit((l, id) => edits.setCell(l, id, boxId, cell, patch)),
  };
}

// Clique/toque numa gaveta ou numa caixa no 3D (a cena manda id, drawerId, toolId do mesmo jeito):
// armário pescador vai para usePescador, gaveteiro para useCabinet.
export function useOpenDispatch(layout, cab, pes) {
  const ref = useRef(null);
  ref.current = (id, drawerId, toolId) => ((layout.pescadores || []).some((p) => p.id === id) ? pes.onOpenBoxRef : cab.onOpenDrawerRef).current?.(id, drawerId, toolId);
  return ref;
}
