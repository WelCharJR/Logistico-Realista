import { useEffect, useRef, useState } from "react";
import * as edits from "../domain/tools/cabinetEdits.js";
import { askConfirm, askText } from "../ui/common/dialogs.js";
import { useCheckouts } from "../ui/tools/checkoutContext.js";
import { cabinetWithCheckouts, removalProblem } from "../domain/tools/checkouts.js";

const WHY = {
  alta: "Não cabe: ferramenta alta demais para gaveta rasa.",
  cheia: "Não cabe: gaveta cheia.",
  prateleira: "A caixa de estampos vai na prateleira do quadro.",
  grossa: "Grande demais para pendurar: use a prateleira.",
  ocupado: "Não cabe aí: encosta em outra ferramenta.",
  quadroCheio: "Não cabe: não há espaço livre no quadro.",
};

// Gaveteiro selecionado, gaveta aberta e ferramenta destacada, e as edições (adicionar, editar,
// saída/devolução, calibração). selected é o id selecionado na tela (kanban, área ou gaveteiro).
// openTool({ cabinetId, drawerId, toolId }): abre a gaveta e destaca a ferramenta (busca).
// toolbox: caixa de ferramentas (useToolbox); com ela aberta, o toque na ferramenta a põe na caixa.
// buildingId: o hangar aberto (retiradas de ferramentas: não remove o que está fora).
export function useCabinet({ layout, setLayout, viewOnly, selected, setSelected, setNotice, buildingId = null, toolbox = null }) {
  const checkouts = useCheckouts();
  const [openDrawer, setOpenDrawer] = useState(null); // { cabinetId, drawerId }
  const [toolId, setToolId] = useState(null);
  const [stampSlot, setStampSlot] = useState(null); // posição escolhida no cartão da caixa de estampos (marcada na cena)
  const stored = (layout.cabinets || []).find((c) => c.id === selected) || null;
  // para mostrar: ferramentas retiradas na nuvem aparecem fora (as edições usam só os ids)
  const cabinet = stored && checkouts && buildingId ? cabinetWithCheckouts(stored, buildingId, checkouts.open(buildingId, layout)) : stored;

  // selecionou outra coisa (ou o gaveteiro sumiu): fecha a gaveta
  useEffect(() => {
    if (openDrawer && (!cabinet || cabinet.id !== openDrawer.cabinetId)) {
      setOpenDrawer(null);
      setToolId(null);
    }
  }, [cabinet?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // caixa aberta: nenhuma ferramenta fica escolhida (o cartão dela e a câmera de perto saem)
  const boxOpen = Boolean(toolbox) && toolbox.view !== "fechada";
  useEffect(() => {
    if (boxOpen) setToolId(null);
  }, [boxOpen]);

  const open = (cabinetId, drawerId, tool = null) => {
    setSelected(cabinetId);
    setOpenDrawer({ cabinetId, drawerId });
    setToolId(tool);
  };
  const close = () => {
    setOpenDrawer(null);
    setToolId(null);
  };
  // clique no 3D: na gaveta aberta escolhe a ferramenta; noutra gaveta, abre essa
  const onOpenDrawerRef = useRef(null);
  onOpenDrawerRef.current = (cabinetId, drawerId, tool) => {
    if (tool && boxOpen) {
      if (openDrawer?.cabinetId !== cabinetId || openDrawer.drawerId !== drawerId) open(cabinetId, drawerId); // quadro: à vista com a área fechada
      return toolbox.tap({ cabinetId, toolId: tool });
    }
    if (openDrawer?.cabinetId === cabinetId && openDrawer.drawerId === drawerId) return tool && setToolId(tool);
    // no quadro as ferramentas já estão à vista: o clique abre a área com a ferramenta escolhida
    const board = (layout.cabinets || []).find((c) => c.id === cabinetId)?.model === "quadro";
    open(cabinetId, drawerId, board ? tool : null);
  };
  // quadro: ferramenta arrastada para outro lugar (a cena já confere se cabe: ok)
  const onPlaceToolRef = useRef(null);
  onPlaceToolRef.current = (placed) => {
    if (!placed || viewOnly) return;
    if (!placed.ok) return setNotice(WHY.ocupado);
    const { cabinetId, toolId, at } = placed;
    const r = tryEdit((l) => edits.placeTool(l, cabinetId, toolId, at));
    if (r) setToolId(toolId);
  };
  // Esc fecha a gaveta
  useEffect(() => {
    if (!openDrawer) return;
    const onKey = (e) => e.key === "Escape" && !e.target.closest?.("input, select, textarea") && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openDrawer]);

  const edit = (fn) => !viewOnly && setLayout((prev) => fn(prev));
  // edições que podem ser recusadas: confere no layout atual e avisa o motivo
  const tryEdit = (run) => {
    if (viewOnly) return false;
    const r = run(layout);
    if (r.error) return setNotice(WHY[r.error === "cheia" && cabinet?.model === "quadro" ? "quadroCheio" : r.error]), false;
    setLayout(() => r.layout);
    return r;
  };
  const ids = () => [openDrawer?.cabinetId, toolId];
  // FOD: o registro de uma ferramenta fora não pode sumir junto com ela
  const blocked = (where) => {
    const problem = checkouts && buildingId ? removalProblem(layout, buildingId, checkouts.open(buildingId, layout), where, { waiting: checkouts.mode === "wait" }) : null;
    if (problem) setNotice(problem);
    return Boolean(problem);
  };

  return {
    cabinet,
    buildingId,
    layout,
    openDrawer,
    toolId,
    setToolId,
    toolbox,
    // toque na lista do cartão: com a caixa aberta, a ferramenta vai para ela
    pickTool: (id) => (boxOpen ? toolbox.tap({ cabinetId: cabinet.id, toolId: id }) : setToolId(id === toolId ? null : id)),
    stampSlot,
    setStampSlot,
    onOpenDrawerRef,
    onPlaceToolRef,
    // apagar pela bolha do celular passa por aqui também: true = recusado (aviso já dado)
    removalBlocked: (cabinetId) => blocked({ cabinetId }),
    openTool: ({ cabinetId, drawerId, toolId: t }) => open(cabinetId, drawerId, t),
    openDrawerById: (drawerId) => cabinet && open(cabinet.id, drawerId, null),
    closeDrawer: close,
    // model "quadro": quadro de ferramentas
    add: async (model = null) => {
      if (viewOnly) return;
      const board = model === "quadro";
      const name = await askText({ title: board ? "Novo quadro de ferramentas" : "Novo gaveteiro", label: "Nome (vazio usa o nome genérico)", confirm: "Adicionar" });
      if (name === null) return;
      const r = edits.addCabinet(layout, name, 0, 0, model);
      setLayout(() => r.layout);
      setSelected(r.id);
      setNotice((board ? "Quadro adicionado" : "Gaveteiro adicionado") + ". Arraste-o para o local desejado.");
    },
    rename: (name) => cabinet && edit((l) => edits.renameCabinet(l, cabinet.id, name)),
    rotate: (delta) => cabinet && edit((l) => edits.rotateCabinet(l, cabinet.id, delta)),
    remove: async () => {
      if (!cabinet || viewOnly || blocked({ cabinetId: cabinet.id }) || !(await askConfirm({ title: `Remover ${cabinet.model === "quadro" ? "o quadro" : "o gaveteiro"} ${cabinet.id}?`, body: "Todas as ferramentas dele saem junto.", confirm: "Remover", danger: true }))) return;
      close();
      setSelected(null);
      edit((l) => edits.removeCabinet(l, cabinet.id));
    },
    addTool: (tool) => {
      const r = tryEdit((l) => edits.addTool(l, openDrawer.cabinetId, openDrawer.drawerId, tool));
      if (r) setToolId(r.toolId);
      return Boolean(r);
    },
    updateTool: (patch) => tryEdit((l) => edits.updateTool(l, ...ids(), patch)),
    removeTool: () => {
      if (blocked({ cabinetId: openDrawer?.cabinetId, toolId })) return;
      edit((l) => edits.removeTool(l, ...ids()));
      setToolId(null);
    },
    checkOut: (who) => edit((l) => edits.checkOut(l, ...ids(), who, Date.now())),
    checkIn: () => edit((l) => edits.checkIn(l, ...ids())),
    calibrate: () => edit((l) => edits.calibrate(l, ...ids(), Date.now())),
  };
}
