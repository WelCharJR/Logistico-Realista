import * as THREE from "three";
import { createDrawerView, drawerFocus, DRAWER } from "./drawerView.js";
import { createToolModels } from "../tools/toolModels.js";

// Modelos das ferramentas: um conjunto só para o app (carregados na primeira gaveta aberta e
// reaproveitados nas próximas e nos outros hangares).
let shared = null;
const toolModels = () => (shared ??= createToolModels());

// Liga a gaveta aberta (estado do app: { cabinetId, drawerId } ou null) à cena e à câmera:
// abrir leva a câmera até a gaveta; fechar volta para a vista de antes.
export function createDrawerControl(stage, { focusRef, rig, layoutRef, models = toolModels() }) {
  const view = createDrawerView(stage, { models, reducedMotion: stage.reducedMotion });
  let before = null; // vista da câmera antes da primeira gaveta
  let key = null;
  let shape = null; // o que a gaveta aberta mostra em 3D: ferramentas, tipo, tamanho e quem está fora
  const shapeOf = (cabinet, drawerId) => JSON.stringify(cabinet.drawers.find((d) => d.id === drawerId)?.tools.map((t) => [t.id, t.type, t.size, !!t.out]));

  function sync(open, { refresh = false } = {}) {
    const next = open ? open.cabinetId + "/" + open.drawerId : null;
    if (!next) {
      if (key) view.close();
      key = null;
      shape = null;
      if (before) focusRef.current(before.x, before.z, before.radius, before.angle);
      before = null;
      return;
    }
    const cabinet = (layoutRef.current.cabinets || []).find((c) => c.id === open.cabinetId);
    const group = stage.cabinetMeshes.get(open.cabinetId);
    if (!cabinet || !group) return sync(null);
    if (next === key && !refresh) return;
    const moveCamera = next !== key;
    const nextShape = shapeOf(cabinet, open.drawerId);
    // editar código ou nome: não refaz a gaveta (as ferramentas piscavam a cada letra)
    if (!moveCamera && nextShape === shape) return view.setData(cabinet);
    shape = nextShape;
    if (!key) before = rig.view();
    key = next;
    view.open(group, cabinet, open.drawerId, { instant: !moveCamera });
    if (!moveCamera) return;
    const drawer = group.userData.drawers.find((d) => d.userData.drawerId === open.drawerId);
    const point = group.localToWorld(new THREE.Vector3(0, drawer.position.y, drawer.userData.closedZ + DRAWER.slide + DRAWER.interiorZ));
    const v = drawerFocus(cabinet, point, stage.host.clientWidth > 900 ? 0.45 : 0); // estreita: cartão embaixo
    focusRef.current(v.x, v.z, v.radius, v.angle, v.y);
  }

  return {
    sync,
    highlight: view.highlight,
    pick: view.pick,
    update: view.update,
    dispose: view.dispose,
  };
}
