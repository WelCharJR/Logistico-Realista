import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useMobileHangar } from "./useMobileHangar.js";
import MobileTop from "../ui/mobile/MobileTop.jsx";
import KanbanModal from "../ui/hangar/KanbanModal.jsx";
import ActionBubbles from "../ui/mobile/ActionBubbles.jsx";
import MobileContent from "./MobileContent.jsx";
import { useMobileSelection } from "./useMobileSelection.js";

// Tela do hangar no celular: a cena ocupa tudo; em cima só a busca e o Ver | Editar.
// Visitante (sem permissão de editor) que toca em Editar vê o login, não o modo de edição.
export default function MobileHangarScreen({ store, setNotice, cloud, pickRef, onOtherHangar }) {
  const [loginOpen, setLoginOpen] = useState(false);
  const h = useMobileHangar({ store, setNotice, cloud, pickRef, onOtherHangar, onArrive: () => {} });
  const toggle = () => {
    if (!h.toggleViewOnly()) setLoginOpen(true);
  };
  const inspected = h.layout.kanbans.find((k) => k.id === h.inspectedKanban);
  const setInset = (px) => {
    h.refs.insetRef.current = px;
    h.refs.insetFnRef.current(px);
  };
  const goTo = (id, kind) => h.nav.openNav(kind === "area" ? id : undefined);
  const sel = useMobileSelection(h, { onGo: goTo, onMove: () => {} });
  // a cena manda o toque para cá (touchInput lê touchRef a cada toque)
  h.refs.touchRef.current = { mode: "camera", onTap: sel.onTap };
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
      {h.selected && sel.bubbles.length > 0 && <ActionBubbles screenOfRef={h.refs.screenOfRef} id={h.selected} actions={sel.bubbles} onAction={sel.onAction} />}
      {sel.content && <MobileContent h={h} content={sel.content} onClose={() => sel.setContent(null)} setInset={setInset} onRouteToArea={(id) => goTo(id, "area")} />}
      {sel.undo && (
        <div className="log-m-undo" role="status">
          <span>{sel.undo.name} apagado</span>
          <button onClick={() => (store.stepHistory(-1), sel.setUndo(null))}>Desfazer</button>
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
