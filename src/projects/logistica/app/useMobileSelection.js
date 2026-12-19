import { useEffect, useState } from "react";
import { actionsFor } from "../domain/mobile/bubbles.js";
import { removeWithUndo, restoreItem } from "../domain/hangar/items.js";
import { routeTap } from "../domain/mobile/tap.js";
import { isLastEntrance } from "../domain/rooms/entrances.js";
import { askConfirm } from "../ui/common/dialogs.js";
import { findStation } from "../domain/stations/stations.js";
import { removeStation, restoreArea } from "../domain/stations/stationEdits.js";
import { AREA_TYPES } from "../domain/hangar/stationLayout.js";

// Seleção no celular: o toque escolhe o objeto (bolhas ao lado), as bolhas abrem o conteúdo na
// folha ou apagam. content: null | { type: "kanban" | "cabinet" | "pescador" | "room" | "edit", id }.
// extra: { onGo(id, kind), onMove(id) } — rota e mover (outras partes da tela).
export function useMobileSelection(h, extra) {
  const { layout, setLayout, selected, setSelected, viewOnly, cab, pes } = h;
  const [content, setContent] = useState(null);
  const [undo, setUndo] = useState(null); // { name, removed }: "Desfazer" põe de volta só o apagado
  const kindOf = (id) =>
    layout.kanbans.some((k) => k.id === id) ? "kanban" : (layout.cabinets || []).some((c) => c.id === id) ? "cabinet" : (layout.brocarios || []).some((b) => b.id === id) ? "brocario" : (layout.pescadores || []).some((p) => p.id === id) ? "pescador" : (layout.rooms || []).some((r) => r.id === id) ? "room" : layout.areas.some((a) => a.id === id) ? "area" : layout.paths.some((p) => p.id === id) ? "path" : findStation(layout, id) ? "station" : null;
  const stationName = (id) => {
    const st = findStation(layout, id)?.station;
    return st && (AREA_TYPES[st.type]?.label || "Estação") + " " + id;
  };
  const nameOf = (id) => stationName(id) || [...layout.kanbans, ...(layout.cabinets || []), ...(layout.brocarios || []), ...(layout.pescadores || []), ...(layout.rooms || []), ...layout.areas, ...layout.paths].find((o) => o.id === id)?.name || id;
  // o objeto sumiu (apagado aqui ou por outro editor): fecha bolhas e folha
  useEffect(() => {
    if (selected && !kindOf(selected)) setSelected(null);
    if (content && !kindOf(content.id)) setContent(null);
  }, [layout]); // eslint-disable-line react-hooks/exhaustive-deps

  const onTap = (hit) => {
    const r = routeTap(hit, { selected, contentId: content?.id ?? null, openCabinetId: cab.cabinet?.id ?? null, openPescadorId: pes?.pescador?.id ?? null, boxOpen: h.toolbox.view !== "fechada" });
    if (r.type === "openBox") {
      if (r.closeContent) setContent(null);
      setSelected(r.id);
      return h.setSelectedSlotId(r.slotId);
    }
    if (r.type === "openDrawer") return h.onOpenDrawerRef.current?.(r.id, r.drawerId, r.toolId); // gaveta ou caixa
    if (r.closeContent) setContent(null);
    setSelected(r.type === "select" ? r.id : null);
  };
  // apaga só este objeto e guarda o que saiu (o "Desfazer" põe de volta só ele)
  const remove = (id) => {
    if (kindOf(id) === "cabinet" && cab?.removalBlocked?.(id)) return; // FOD: ferramentas fora
    const hit = findStation(layout, id);
    if (hit) {
      // estação: a área continua; o "Desfazer" devolve a área como estava
      setLayout((l) => removeStation(l, id));
      setSelected(null);
      if (content?.id === id) setContent(null);
      return setUndo({ name: nameOf(id), area: hit.area });
    }
    const { removed } = removeWithUndo(layout, id);
    if (!removed) return isLastEntrance(layout, id) && h.setNotice?.("O hangar precisa de pelo menos uma entrada");
    setLayout((l) => removeWithUndo(l, id).layout);
    setSelected(null);
    if (content?.id === id) setContent(null);
    setUndo({ name: removed.item.name || id, removed });
  };
  const undoRemove = () => {
    if (undo?.area) {
      const back = restoreArea(layout, undo.area); // null: o id da estação já foi reaproveitado
      if (back) setLayout(back);
      else h.setNotice?.("Não dá para desfazer: a estação já foi trocada por outra.");
    }
    else if (undo) setLayout((l) => restoreItem(l, undo.removed));
    setUndo(null);
  };
  const onAction = (action) => {
    const id = selected;
    const kind = kindOf(id);
    if (action === "Ver conteúdo") setContent({ type: "kanban", id });
    else if (action === "Ver ferramentas") setContent({ type: "cabinet", id });
    else if (action === "Ver brocas") setContent({ type: "brocario", id });
    else if (action === "Ver caixas") setContent({ type: "pescador", id });
    else if (action === "Ver sala") setContent({ type: "room", id });
    else if (action === "Editar" || action === "Ver estação") setContent({ type: "edit", id });
    else if (action === "Ir até") extra.onGo(id, kind);
    else if (action === "Mover") extra.onMove(id);
    else if (action === "Apagar") askConfirm({ title: "Apagar " + nameOf(id) + "?", confirm: "Apagar", danger: true }).then((ok) => ok && remove(id));
  };
  const kind = selected && kindOf(selected);
  return { content, setContent, onTap, onAction, remove, bubbles: kind && !content ? actionsFor(kind, !viewOnly) : [], undo, setUndo, undoRemove };
}
