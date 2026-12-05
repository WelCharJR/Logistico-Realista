import { HALF, alignTo, collisionAt } from "../../domain/hangar/placement.js";
import { lift } from "../motion/liftMotion.js";

// Arrastar um objeto do chão do hangar (estante de kanban, gaveteiro ou armário pescador): encaixe no alinhamento
// dos outros, aviso de colisão e, ao soltar, volta ao último lugar livre se não couber.
// O estado fica em controls (dragging = id, dragKind, lastValid, blocked), que o resto da cena lê.
const LIST = { kanban: "kanbans", cabinet: "cabinets", pescador: "pescadores" };
const NAMES = { kanban: "em cima do", cabinet: "em cima do", pescador: "em cima do", area: "dentro da estação", path: "bloqueando o caminho" };

export function createItemDrag(stage, controls, { layoutRef, setLayout, setNotice }) {
  const { kanbanMeshes, cabinetMeshes, pescadorMeshes, dragFx, lifts, reducedMotion } = stage;
  const meshOf = () => ({ cabinet: cabinetMeshes, pescador: pescadorMeshes }[controls.dragKind] || kanbanMeshes).get(controls.dragging);
  return {
    begin(o) {
      controls.dragging = o.userData.id;
      controls.dragKind = o.userData.kind in LIST ? o.userData.kind : "kanban";
      controls.lastValid = { x: o.position.x, z: o.position.z };
      controls.blocked = null;
      controls.dragMoved = false;
    },
    // point: posição do mouse no chão, já na malha
    move(point) {
      const id = controls.dragging,
        kind = controls.dragKind,
        m = meshOf(),
        current = layoutRef.current;
      if (!m) return;
      controls.dragMoved = true;
      const others = [...current.kanbans, ...(current.cabinets || []), ...(current.pescadores || [])].filter((k) => k.id !== id);
      const p = alignTo(point, others);
      m.position.x = p.x;
      m.position.z = p.z;
      const rotation = (current[LIST[kind]] || []).find((k) => k.id === id)?.rotation || 0;
      const blocked = collisionAt({ id, x: p.x, z: p.z, rotation }, current, kind);
      if (!blocked) controls.lastValid = { x: p.x, z: p.z };
      controls.blocked = blocked;
      dragFx.show(p, rotation, blocked, p.guides, kind === "kanban" ? null : HALF[kind]);
      // começou a arrastar de verdade: a estante sobe (um clique sozinho não levanta nada)
      if (kind === "kanban" && !reducedMotion && lifts.get(id)?.kind !== "up") lifts.set(id, lift("up", m.position.y, performance.now()));
    },
    drop() {
      const id = controls.dragging,
        kind = controls.dragKind,
        m = meshOf();
      controls.dragging = null;
      controls.dragKind = null;
      dragFx.hide();
      if (!m || !controls.dragMoved) return; // só clicou: nada mudou de lugar
      const back = controls.blocked && controls.lastValid;
      const slide = back && kind === "kanban" ? { from: { x: m.position.x, z: m.position.z }, to: { ...controls.lastValid } } : null;
      if (back) {
        setNotice(`Não cabe ali (${NAMES[controls.blocked.kind]} ${controls.blocked.id}). Voltou para o último lugar livre.`);
        m.position.x = controls.lastValid.x;
        m.position.z = controls.lastValid.z;
      }
      if (kind === "kanban" && (lifts.get(id)?.kind === "up" || slide)) lifts.set(id, { ...lift("down", m.position.y, performance.now()), slide });
      const final = { x: m.position.x, z: m.position.z }; // guardado agora: a animação mexe na posição depois
      controls.blocked = null;
      controls.lastValid = null;
      const key = LIST[kind];
      setLayout((prev) => ({ ...prev, [key]: (prev[key] || []).map((k) => (k.id === id ? { ...k, x: final.x, z: final.z } : k)) }));
      if (!back) setNotice("Posição salva neste navegador.");
    },
  };
}
