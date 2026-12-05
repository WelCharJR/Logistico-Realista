import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useMobileHangar } from "./useMobileHangar.js";
import MobileTop from "../ui/mobile/MobileTop.jsx";
import KanbanModal from "../ui/hangar/KanbanModal.jsx";
import ActionBubbles from "../ui/mobile/ActionBubbles.jsx";
import MobileContent from "./MobileContent.jsx";
import { useMobileSelection } from "./useMobileSelection.js";
import MobileRoute, { useMobileRoute } from "./MobileRoute.jsx";
import MoveControls from "../ui/mobile/MoveControls.jsx";
import AddButton from "../ui/mobile/AddButton.jsx";
import { useTapMove } from "./useTapMove.js";
import { addCabinetAt, addKanbanAt } from "../domain/hangar/items.js";
import { useMobileDraw } from "./useMobileDraw.js";
import DrawBar from "../ui/mobile/DrawBar.jsx";
import MobileSheet from "../ui/mobile/MobileSheet.jsx";
import AreaPresetCard from "../ui/hangar/AreaPresetCard.jsx";

// Tela do hangar no celular: a cena ocupa tudo; em cima só a busca e o Ver | Editar.
// Visitante (sem permissão de editor) que toca em Editar vê o login, não o modo de edição.
export default function MobileHangarScreen({ store, setNotice, cloud, pickRef, onOtherHangar }) {
  const [loginOpen, setLoginOpen] = useState(false);
  const arrivedRef = useRef(() => {});
  const h = useMobileHangar({ store, setNotice, cloud, pickRef, onOtherHangar, onArrive: () => arrivedRef.current() });
  const toggle = () => {
    if (!h.toggleViewOnly()) setLoginOpen(true);
  };
  const inspected = h.layout.kanbans.find((k) => k.id === h.inspectedKanban);
  const setInset = (px) => {
    h.refs.insetRef.current = px;
    h.refs.insetFnRef.current(px);
  };
  const route = useMobileRoute(h.nav);
  const goTo = (id, kind) => {
    sel.setContent(null);
    route.go(id, kind);
  };
  const move = useTapMove({ layout: h.layout, setLayout: h.setLayout, setNotice, enabled: !h.viewOnly, previewRef: h.refs.movePreviewRef, tapMoveRef: h.refs.tapMoveRef });
  const startMove = (id, opts) => {
    sel.setContent(null);
    move.start(id, opts);
  };
  const sel = useMobileSelection(h, { onGo: goTo, onMove: startMove });
  // "+": kanban/gaveteiro nascem no centro da tela e já entram no mover (✕ desiste e ele some)
  const add = (kind) => {
    const t = h.refs.rigRef.current?.controls.target || { x: 0, z: 0 };
    const at = { x: Math.round(t.x * 2) / 2, z: Math.round(t.z * 2) / 2 };
    if (kind === "kanban" || kind === "cabinet") {
      const r = kind === "kanban" ? addKanbanAt(h.layout, at) : addCabinetAt(h.layout, at);
      const key = kind === "kanban" ? "kanbans" : "cabinets";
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
  // voltou para Ver no meio do desenho: desiste
  useEffect(() => {
    if (h.viewOnly && mdraw.draw) mdraw.end();
  }, [h.viewOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  // chegou: fecha a rota e abre o conteúdo do destino
  arrivedRef.current = () => {
    const id = h.nav.destination?.id;
    route.stop();
    if (!id) return;
    h.setSelected(id);
    if (h.layout.kanbans.some((k) => k.id === id)) sel.setContent({ type: "kanban", id });
  };
  // a cena manda o toque para cá (touchInput lê touchRef a cada toque)
  h.refs.touchRef.current = move.state
    ? { mode: "move", movingId: move.state.id, onDragItem: move.drag, onDragEnd: () => {}, onTap: (hit) => hit?.floor && move.drag(hit.floor) }
    : mdraw.draw
      ? { mode: mdraw.draw.stage === "preset" ? "preset" : "draw", onTap: mdraw.onTap }
      : { mode: "camera", onTap: sel.onTap };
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
      <MobileTop search={h.search} viewOnly={h.viewOnly} onToggle={toggle} />
      {loginOpen && (
        <div className="log-m-login" role="dialog" aria-label="Entrar para editar">
          <p>Entre com um e-mail de editor para editar.</p>
          {cloud?.account}
          <button className="log-close" onClick={() => setLoginOpen(false)} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>
      )}
      {move.state && <MoveControls screenOfRef={h.refs.screenOfRef} state={move.state} onRotate={move.rotate} onConfirm={move.confirm} onCancel={move.cancel} />}
      {!h.viewOnly && !move.state && !route.active && !sel.content && !mdraw.draw && <AddButton onAdd={add} />}
      {mdraw.draw?.stage === "choose" && (
        <MobileSheet snap="mid" onSnap={(st) => st === "closed" && mdraw.end()} onHeight={setInset} peek={<div className="log-sheet-peek"><div><b>Nova área</b><small>Escolha uma estação pronta ou desenhe livre</small></div></div>}>
          <AreaPresetCard preset={h.drawing.areaPreset} onChoose={mdraw.choose} onRotate={h.drawing.rotatePreset} onClose={mdraw.end} />
        </MobileSheet>
      )}
      {mdraw.draw && mdraw.draw.stage !== "choose" && (
        <DrawBar draw={mdraw.draw} points={mdraw.points} canFinish={mdraw.canFinish} pathType={h.drawing.pathType} onPathType={h.drawing.choosePathType} onUndo={() => h.refs.drawRef.current?.undoPoint()} onFinish={mdraw.finish} onCancel={mdraw.end} onRotate={h.drawing.rotatePreset} onPlace={mdraw.place} />
      )}
      {h.selected && sel.bubbles.length > 0 && !route.active && !move.state && !mdraw.draw && <ActionBubbles screenOfRef={h.refs.screenOfRef} id={h.selected} actions={sel.bubbles} onAction={sel.onAction} />}
      {route.active && !sel.content && <MobileRoute nav={h.nav} route={route} layout={h.layout} setInset={setInset} />}
      {sel.content && <MobileContent h={h} content={sel.content} onClose={() => sel.setContent(null)} setInset={setInset} onRouteToArea={(id) => goTo(id, "area")} onRemove={sel.remove} />}
      {sel.undo && !h.viewOnly && (
        <div className="log-m-undo" role="status">
          <span>{sel.undo.name} apagado</span>
          <button onClick={sel.undoRemove}>Desfazer</button>
        </div>
      )}
      {inspected && (
        <KanbanModal
          inspected={inspected}
          viewOnly={h.viewOnly}
          selectedSlotId={h.selectedSlotId}
          focusedSlotId={h.focusedSlotId}
          onClose={h.actions.closeKanban}
          onSelectSlot={h.setSelectedSlotId}
          onUpdateSlot={h.actions.updateSlot}
        />
      )}
    </div>
  );
}
