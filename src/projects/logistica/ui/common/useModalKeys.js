import { useEffect, useRef } from "react";
import { trapTab } from "../../domain/ui/focusTrap.js";

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Janela feita à mão (modal do kanban, gaveta Materiais): ao abrir leva o foco para dentro, Esc
// fecha, o Tab não escapa para a tela de trás e, ao fechar, o foco volta para onde estava.
export function useModalKeys(onClose) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const before = document.activeElement;
    if (!box.contains(document.activeElement)) box.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
      } else if (e.key === "Tab") {
        const next = trapTab([...box.querySelectorAll(FOCUSABLE)], document.activeElement, e.shiftKey);
        if (next) {
          e.preventDefault();
          next.focus();
        }
      }
    };
    box.addEventListener("keydown", onKey);
    return () => {
      box.removeEventListener("keydown", onKey);
      if (before?.isConnected) before.focus?.({ preventScroll: true });
    };
  }, []);
  return ref;
}
