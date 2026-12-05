import { useState } from "react";
import { X } from "lucide-react";
import { useMobileHangar } from "./useMobileHangar.js";
import MobileTop from "../ui/mobile/MobileTop.jsx";
import KanbanModal from "../ui/hangar/KanbanModal.jsx";

// Tela do hangar no celular: a cena ocupa tudo; em cima só a busca e o Ver | Editar.
// Visitante (sem permissão de editor) que toca em Editar vê o login, não o modo de edição.
export default function MobileHangarScreen({ store, setNotice, cloud, pickRef, onOtherHangar }) {
  const [loginOpen, setLoginOpen] = useState(false);
  const h = useMobileHangar({ store, setNotice, cloud, pickRef, onOtherHangar, onArrive: () => {} });
  const toggle = () => {
    if (!h.toggleViewOnly()) setLoginOpen(true);
  };
  const inspected = h.layout.kanbans.find((k) => k.id === h.inspectedKanban);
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
