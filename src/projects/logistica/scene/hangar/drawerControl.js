import * as THREE from "three";
import { createDrawerView, drawerFocus, DRAWER } from "./drawerView.js";
import { sharedToolModels as toolModels } from "../tools/toolModels.js";
import { boardFocus, createBoardView } from "./boardView.js";
import { focusView } from "../../domain/mobile/focus.js";
import { BOARD_VIEW } from "../../domain/tools/cabinet.js";
import { isSetCase } from "../../domain/tools/rivetSets.js";

// Perto da caixa de estampos (25 cm): a distância mínima da câmera de perto, mirando um pouco acima
// da espuma, para ver qual estampo o pino aponta.
const STAMP_VIEW = { radius: 0.85, y: 0.03, small: 0.6 }; // small: caixa do squeezer, menor

// Liga a gaveta aberta (estado do app: { cabinetId, drawerId } ou null) à cena e à câmera:
// abrir leva a câmera até a gaveta; fechar com o gaveteiro ainda selecionado (sync(null, { stay }))
// deixa a câmera de frente para ele; fechar de vez volta para a vista de antes, depois de
// restoreDelay ms (outra gaveta aberta logo em seguida cancela a volta: a câmera não sobe e desce).
export function createDrawerControl(stage, { focusRef, rig, layoutRef, models = toolModels(), restoreDelay = 250 }) {
  const drawerView = createDrawerView(stage, { models, reducedMotion: stage.reducedMotion });
  // quadro de ferramentas: a "gaveta" é uma área do quadro (as ferramentas já estão à vista)
  const boardView = createBoardView(stage, { reducedMotion: stage.reducedMotion });
  let view = drawerView;
  // vista da câmera antes da primeira gaveta, dividida com a caixa do pescador (pescadorControl):
  // ir de uma para a outra não devolve a câmera no meio
  const mem = (stage.closeUpMem ??= { before: null });
  let key = null;
  let cabinetId = null; // gaveteiro da última gaveta aberta
  let restore = null; // volta à vista de antes, agendada
  // câmera de perto dos gaveteiros (gaveta aberta ou de frente para um): zoom e giro usam os limites de perto
  const setCloseUp = () => stage.state && (stage.state.closeUp = Boolean(mem.before));
  let shape = null; // o que a gaveta aberta mostra em 3D: ferramentas, tipo, tamanho e quem está fora
  // caixa de estampos escolhida: a câmera chega perto dela (vista da gaveta guardada para voltar)
  let drawerLook = null; // { x, z, radius, angle, y } da gaveta ou da área aberta
  let near = null; // id da caixa de estampos com a câmera perto (ou à espera do modelo)
  let nearDone = false;
  const look = (v) => ((drawerLook = v), focusRef.current(v.x, v.z, v.radius, v.angle, v.y));
  const toolOf = (id) => {
    const cab = (layoutRef.current.cabinets || []).find((c) => c.id === cabinetId);
    return cab?.drawers.flatMap((d) => d.tools).find((t) => t.id === id);
  };
  const highlight = (id) => {
    view.highlight(id);
    const stamps = id && key && isSetCase(toolOf(id)?.type) ? id : null;
    if (stamps === near) return;
    if (!stamps && near && nearDone && drawerLook) focusRef.current(drawerLook.x, drawerLook.z, drawerLook.radius, drawerLook.angle, drawerLook.y); // saiu da caixa: volta a ver a gaveta
    near = stamps;
    nearDone = false;
  };
  // a cada quadro: com o modelo da caixa no lugar (gaveta parada), voa até ela
  const flyNear = () => {
    if (!near || nearDone || !drawerLook) return;
    const p = view.toolPoint?.(near);
    if (!p) return;
    nearDone = true;
    const radius = toolOf(near)?.type === "caixa-squeezer" ? STAMP_VIEW.small : STAMP_VIEW.radius;
    const shift = stage.host.clientWidth > 900 ? radius * 0.17 : 0; // tela larga: a caixa à esquerda do cartão
    const a = drawerLook.angle;
    focusRef.current(p.x + Math.cos(a) * shift, p.z - Math.sin(a) * shift, radius, a, p.y + STAMP_VIEW.y);
  };
  const shapeOf = (cabinet, drawerId) => JSON.stringify(cabinet.drawers.find((d) => d.id === drawerId)?.tools.map((t) => [t.id, t.type, t.size, !!t.out, t.stamps ?? null]));

  function sync(open, { refresh = false, stay = null } = {}) {
    const next = open ? open.cabinetId + "/" + open.drawerId : null;
    if (!next) {
      const wasOpen = key;
      if (key) view.close();
      view = drawerView;
      key = null;
      near = null; // fechou a gaveta: a câmera segue a regra de sempre
      drawerLook = null;
      shape = null;
      if (!mem.before) return;
      // um gaveteiro continua selecionado (o mesmo, ou outro clicado agora): de frente para ele,
      // e a vista de antes fica guardada para quando sair dos gaveteiros
      const cabinet = stay && (layoutRef.current.cabinets || []).find((c) => c.id === stay);
      if (cabinet) {
        const moved = stay !== cabinetId;
        cabinetId = stay;
        if (wasOpen || moved) {
          const v = cabinet.model === "quadro" ? focusView(layoutRef.current, cabinet.id) : { ...drawerFocus(cabinet, { x: cabinet.x, y: 0.5, z: cabinet.z }, 0), radius: 3 };
          focusRef.current(v.x, v.z, v.radius, v.angle, v.y);
        }
        return;
      }
      if (stay && (layoutRef.current.pescadores || []).some((p) => p.id === stay)) return; // foi para um pescador: a caixa cuida da câmera
      clearTimeout(restore);
      restore = setTimeout(() => {
        restore = null;
        if (key || !mem.before || stage.state?.boxOpen || stage.state?.brocarioOpen) return; // a caixa aberta (ou o brocário) agora é dona da vista
        focusRef.current(mem.before.x, mem.before.z, mem.before.radius, mem.before.angle);
        mem.before = null;
        setCloseUp();
      }, restoreDelay);
      return;
    }
    clearTimeout(restore); // abriu outra gaveta logo depois de fechar: a câmera vai direto para ela
    restore = null;
    const cabinet = (layoutRef.current.cabinets || []).find((c) => c.id === open.cabinetId);
    const group = stage.cabinetMeshes.get(open.cabinetId);
    if (!cabinet || !group) return sync(null);
    if (next === key && !refresh) return;
    const moveCamera = next !== key;
    const nextShape = shapeOf(cabinet, open.drawerId);
    // editar código ou nome: não refaz a gaveta (as ferramentas piscavam a cada letra)
    if (!moveCamera && nextShape === shape) return view.setData(cabinet);
    shape = nextShape;
    if (!key && !mem.before) mem.before = rig.view();
    setCloseUp();
    key = next;
    cabinetId = open.cabinetId;
    const board = group.userData.model === "quadro";
    if ((board ? boardView : drawerView) !== view) view.close();
    view = board ? boardView : drawerView;
    view.open(group, cabinet, open.drawerId, { instant: !moveCamera });
    if (!moveCamera) return;
    if (board) {
      const f = boardFocus(group, open.drawerId);
      const facing = f.back ? { ...cabinet, rotation: (cabinet.rotation || 0) + 180 } : cabinet; // prateleira: por trás
      const v = drawerFocus(facing, f, stage.host.clientWidth > 900 ? 0.45 : 0);
      return look({ ...v, radius: f.back ? 1.6 : BOARD_VIEW.radius });
    }
    const drawer = group.userData.drawers.find((d) => d.userData.drawerId === open.drawerId);
    const point = group.localToWorld(new THREE.Vector3(0, drawer.position.y, drawer.userData.closedZ + DRAWER.slide + DRAWER.interiorZ));
    const v = drawerFocus(cabinet, point, stage.host.clientWidth > 900 ? 0.45 : 0); // estreita: cartão embaixo
    look(v);
  }

  return {
    sync,
    highlight,
    hover: (id) => view.hover(id),
    pick: (raycaster) => view.pick(raycaster),
    // quadro de ferramentas: arrastar a ferramenta para outro lugar (a gaveta não tem)
    grab: (raycaster) => view.grab?.(raycaster) ?? false,
    dragTo: (raycaster) => view.dragTo?.(raycaster),
    release: () => view.release?.() ?? null,
    cancel: () => view.cancel?.(),
    update: (dt) => (drawerView.update(dt), boardView.update(dt), flyNear()),
    dispose: () => {
      clearTimeout(restore);
      boardView.close();
      drawerView.dispose();
    },
  };
}
