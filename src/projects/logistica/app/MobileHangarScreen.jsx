import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useMobileHangar } from "./useMobileHangar.js";
import MobileTop from "../ui/mobile/MobileTop.jsx";
import KanbanModal from "../ui/hangar/KanbanModal.jsx";
import Leaving from "../ui/common/Leaving.jsx";
import ActionBubbles from "../ui/mobile/ActionBubbles.jsx";
import MobileContent from "./MobileContent.jsx";
import { useMobileSelection } from "./useMobileSelection.js";
import MoveControls from "../ui/mobile/MoveControls.jsx";
import AddButton from "../ui/mobile/AddButton.jsx";
import { useTapMove } from "./useTapMove.js";
import { addBoardAt, addBrocarioAt, addCabinetAt, addKanbanAt, addPescadorAt } from "../domain/hangar/items.js";
import { useMobileDraw } from "./useMobileDraw.js";
import { focusView } from "../domain/mobile/focus.js";
import { peekFor } from "../domain/mobile/peek.js";
import DrawBar from "../ui/mobile/DrawBar.jsx";
import MobileSheet from "../ui/mobile/MobileSheet.jsx";
import AreaPresetCard from "../ui/hangar/AreaPresetCard.jsx";
import HangarSheet from "../ui/mobile/HangarSheet.jsx";
import FodPanel from "../ui/tools/FodPanel.jsx";
import ToolboxBar from "../ui/tools/ToolboxBar.jsx";

// Tela do hangar no celular: a cena ocupa tudo; em cima só a busca e o Ver | Editar.
// Conta sem permissão de editor que toca em Editar vê o aviso, não o modo de edição.
export default function MobileHangarScreen({ store, setNotice, cloud, pickRef, pickTick = 0, onOtherHangar, nav = null }) {
  const [loginOpen, setLoginOpen] = useState(false);
  const h = useMobileHangar({ store, setNotice, cloud, pickRef, pickTick, onOtherHangar, onArrive: () => {} });
  const toggle = () => {
    if (!h.toggleViewOnly()) setLoginOpen(true);
  };
  const inspected = h.layout.kanbans.find((k) => k.id === h.inspectedKanban);
  const setInset = (px) => {
    h.refs.insetRef.current = px;
    h.refs.insetFnRef.current(px);
  };
  // "Ir até" e o duplo toque: a câmera vai para a vista aproximada do objeto (sem rota)
  const goTo = (id) => {
    const v = focusView(h.layout, id);
    if (!v) return;
    h.setSelected(id);
    h.focusRef.current(v.x, v.z, v.radius, v.angle, v.y);
  };
  const move = useTapMove({ layout: h.layout, setLayout: h.setLayout, setNotice, enabled: !h.viewOnly, previewRef: h.refs.movePreviewRef, tapMoveRef: h.refs.tapMoveRef });
  const startMove = (id, opts) => {
    sel.setContent(null);
    move.start(id, opts);
  };
  const sel = useMobileSelection(h, { onGo: goTo, onMove: startMove });
  // "+": kanban/gaveteiro/pescador nascem no centro da tela e já entram no mover (✕ desiste e ele some)
  const add = (kind) => {
    const t = h.refs.rigRef.current?.controls.target || { x: 0, z: 0 };
    const at = { x: Math.round(t.x * 2) / 2, z: Math.round(t.z * 2) / 2 };
    const ADD = { kanban: [addKanbanAt, "kanbans"], cabinet: [addCabinetAt, "cabinets"], board: [addBoardAt, "cabinets"], brocario: [addBrocarioAt, "brocarios"], pescador: [addPescadorAt, "pescadores"] };
    if (kind === "room" || kind === "entrance") {
      // sala ou entrada: na parede mais perto do centro da vista, no trecho livre mais perto; já entra no mover
      const r = h.rooms.add(kind === "entrance" ? "entrada" : "generica", at);
      return r && startMove(r.id, { isNew: true });
    }
    if (ADD[kind]) {
      const [create, key] = ADD[kind];
      const r = create(h.layout, at);
      const item = r.layout[key].find((o) => o.id === r.id);
      h.setLayout((l) => ({ ...l, [key]: [...(l[key] || []), item] }));
      h.setSelected(r.id);
      return startMove(r.id, { isNew: true });
    }
    sel.setContent(null);
    h.setSelected(null);
    mdraw.start(kind);
  };
  const mdraw = useMobileDraw(h);
  // caixa de ferramentas aberta: a barra dela no lugar da folha e das bolhas
  const { toolbox } = h;
  const boxOpen = toolbox.view !== "fechada";
  useEffect(() => {
    if (boxOpen) sel.setContent(null);
  }, [boxOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  // voltou para Ver no meio do desenho: desiste
  useEffect(() => {
    if (h.viewOnly && mdraw.draw) mdraw.end();
  }, [h.viewOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  // a cena manda o toque para cá (touchInput lê touchRef a cada toque)
  h.refs.touchRef.current = move.state
    ? { mode: "move", movingId: move.state.id, onDragStart: move.dragStart, onDragItem: move.drag, onDragEnd: () => {}, onTap: (hit) => hit?.floor && (move.dragStart(null), move.drag(hit.floor)) }
    : mdraw.draw
      ? { mode: mdraw.draw.stage === "preset" ? "preset" : "draw", onTap: mdraw.onTap }
      : { mode: "camera", onTap: sel.onTap, onDoubleTap: boxOpen ? null : (hit) => goTo(hit.id) };
  // "Desfazer" depois de apagar: some em 5 s
  useEffect(() => {
    if (!sel.undo) return;
    const id = setTimeout(() => sel.setUndo(null), 5000);
    return () => clearTimeout(id);
  }, [sel.undo]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={"log-app log-mobile" + (h.viewOnly ? " log-view-only" : "")}>
      <section className="log-stage">
        <div className="log-canvas" ref={h.canvas} />
      </section>
      <MobileTop search={h.search} viewOnly={h.viewOnly} onToggle={toggle} account={cloud?.account} />
      {loginOpen && (
        <div className="log-m-login" role="dialog" aria-label="Sem permissão para editar">
          <p>Sua conta só pode ver. Peça a um administrador para mudar seu papel para Editor.</p>
          <button className="log-close" onClick={() => setLoginOpen(false)} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>
      )}
      {move.state && <MoveControls screenOfRef={h.refs.screenOfRef} state={move.state} onRotate={move.rotate} onConfirm={move.confirm} onCancel={move.cancel} />}
      {!h.viewOnly && !move.state && !sel.content && !mdraw.draw && <AddButton onAdd={add} />}
      {mdraw.draw?.stage === "choose" && (
        <MobileSheet snap="mid" onSnap={(st) => st === "closed" && mdraw.end()} onHeight={setInset} peek={<div className="log-sheet-peek"><div><b>Nova área</b><small>Escolha uma estação pronta ou desenhe livre</small></div></div>}>
          <AreaPresetCard preset={h.drawing.areaPreset} onChoose={mdraw.choose} onRotate={h.drawing.rotatePreset} onClose={mdraw.end} />
        </MobileSheet>
      )}
      {mdraw.draw && mdraw.draw.stage !== "choose" && (
        <DrawBar draw={mdraw.draw} points={mdraw.points} canFinish={mdraw.canFinish} pathType={h.drawing.pathType} onPathType={h.drawing.choosePathType} onUndo={() => h.refs.drawRef.current?.undoPoint()} onFinish={mdraw.finish} onCancel={mdraw.end} onRotate={h.drawing.rotatePreset} onPlace={mdraw.place} />
      )}
      {h.selected && !boxOpen && sel.bubbles.length > 0 && !move.state && !mdraw.draw && <ActionBubbles screenOfRef={h.refs.screenOfRef} id={h.selected} {...peekFor({ layout: h.layout, selected: h.selected })} actions={sel.bubbles} onAction={sel.onAction} />}
      <FodPanel layout={h.layout} onPick={(pick) => (toolbox.close(), h.search.pickTool({ buildingId: store.activeId, ...pick }), sel.setContent({ type: "cabinet", id: pick.cabinet.id }))} />
      {sel.content && !boxOpen && <MobileContent h={h} content={sel.content} onClose={() => sel.setContent(null)} setInset={setInset} onRouteToArea={goTo} onRemove={sel.remove} onOpen={(id) => (h.setSelected(id), sel.setContent({ type: "edit", id }))} />}
      {sel.undo && !h.viewOnly && (
        <div className="log-m-undo" role="status">
          <span>{sel.undo.name} apagado</span>
          <button onClick={sel.undoRemove}>Desfazer</button>
        </div>
      )}
      {nav && !boxOpen && !sel.content && !mdraw.draw && !move.state && !inspected && (
        <HangarSheet layout={h.layout} activeId={store.activeId} nav={{ ...nav, onPick: (id) => toolbox.leaving(() => nav.onPick(id)) }} toolbox={toolbox} selected={h.selected} onPickItem={h.search.pickFromList} onHeight={setInset} />
      )}
      <ToolboxBar toolbox={toolbox} onPlace={h.setBoxBar} mobile />
      <Leaving value={inspected}>{(inspected) => (
        <KanbanModal
          inspected={inspected}
          viewOnly={h.viewOnly}
          selectedSlotId={h.selectedSlotId}
          focusedSlotId={h.focusedSlotId}
          onClose={h.actions.closeKanban}
          onSelectSlot={h.setSelectedSlotId}
          onUpdateSlot={h.actions.updateSlot}
        />
      )}</Leaving>
    </div>
  );
}
