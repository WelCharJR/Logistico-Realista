import { useEffect, useState } from "react";
import { actionsFor } from "../domain/mobile/bubbles.js";
import { removeItem } from "../domain/hangar/items.js";

// Seleção no celular: o toque escolhe o objeto (bolhas ao lado), as bolhas abrem o conteúdo na
// folha ou apagam. content: null | { type: "kanban" | "cabinet" | "edit", id }.
// extra: { onGo(id, kind), onMove(id) } — rota e mover (outras partes da tela).
export function useMobileSelection(h, extra) {
  const { layout, setLayout, selected, setSelected, viewOnly, cab, actions } = h;
  const [content, setContent] = useState(null);
  const [undo, setUndo] = useState(null); // { name, at }: "Desfazer" depois de apagar
  const kindOf = (id) =>
    layout.kanbans.some((k) => k.id === id) ? "kanban" : (layout.cabinets || []).some((c) => c.id === id) ? "cabinet" : layout.areas.some((a) => a.id === id) ? "area" : layout.paths.some((p) => p.id === id) ? "path" : null;
  const nameOf = (id) => [...layout.kanbans, ...(layout.cabinets || []), ...layout.areas, ...layout.paths].find((o) => o.id === id)?.name || id;
  // o objeto sumiu (apagado aqui ou por outro editor): fecha bolhas e folha
  useEffect(() => {
    if (selected && !kindOf(selected)) setSelected(null);
    if (content && !kindOf(content.id)) setContent(null);
  }, [layout]); // eslint-disable-line react-hooks/exhaustive-deps

  const onTap = (hit) => {
    if (!hit || hit.floor) {
      setContent(null);
      return setSelected(null);
    }
    if (hit.kind === "kanban" && hit.slotId && selected === hit.id) return actions.openKanban(hit.id, hit.slotId);
    if (hit.kind === "cabinet" && hit.drawerId && cab.cabinet?.id === hit.id) return cab.onOpenDrawerRef.current?.(hit.id, hit.drawerId, hit.toolId ?? null);
    setSelected(hit.id);
  };
  const onAction = (action) => {
    const id = selected;
    const kind = kindOf(id);
    if (action === "Ver conteúdo") setContent({ type: "kanban", id });
    else if (action === "Ver ferramentas") setContent({ type: "cabinet", id });
    else if (action === "Editar") setContent({ type: "edit", id });
    else if (action === "Ir até") extra.onGo(id, kind);
    else if (action === "Mover") extra.onMove(id);
    else if (action === "Apagar") {
      const name = nameOf(id);
      if (!window.confirm("Apagar " + name + "?")) return;
      setLayout((l) => removeItem(l, id));
      setSelected(null);
      if (content?.id === id) setContent(null);
      setUndo({ name, at: Date.now() });
    }
  };
  const kind = selected && kindOf(selected);
  return { content, setContent, onTap, onAction, bubbles: kind && !content ? actionsFor(kind, !viewOnly) : [], undo, setUndo };
}
