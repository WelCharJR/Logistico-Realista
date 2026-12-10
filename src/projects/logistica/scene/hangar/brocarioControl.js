import * as THREE from "three";

// Brocário na cena: a tampa abre para trás quando ele está selecionado e a câmera voa para perto,
// de frente para a caixa, para ler as etiquetas dos furos. Ao sair, a vista de antes volta (como na
// gaveta do gaveteiro); quem manda é o estado do app, aqui só a animação e a câmera.
const DEG = 112;
const NEAR = { radius: 1.15, y: 0.16, shift: 0.32 }; // o mais perto que a caixa inteira cabe na tela

export function createBrocarioControl(stage, { focusRef = null, rig = null, seconds = 0.3, restoreDelay = 250 } = {}) {
  let open = null; // id do brocário com a tampa aberta
  let restore = null;
  const mem = (stage.closeUpMem ??= { before: null }); // vista de antes (dividida com a gaveta e a caixa)
  const setCloseUp = () => stage.state && (stage.state.closeUp = Boolean(mem.before));

  // De frente para a caixa, mirada na altura das etiquetas; numa tela larga o alvo desliza um pouco
  // para a esquerda, para o cartão (à direita) não tapar a caixa.
  const focusOn = (g) => {
    if (!focusRef || !g) return;
    const angle = g.rotation.y;
    const shift = (stage.host?.clientWidth || 0) > 900 ? NEAR.shift : 0;
    const x = g.position.x + Math.cos(angle) * shift;
    const z = g.position.z - Math.sin(angle) * shift;
    focusRef.current(x, z, NEAR.radius, angle, NEAR.y);
  };

  return {
    sync(selectedId) {
      const next = selectedId && stage.brocarioMeshes?.has(selectedId) ? selectedId : null;
      if (next === open) return; // mesma seleção: editar uma broca não mexe na câmera
      const wasOpen = Boolean(open);
      open = next;
      clearTimeout(restore);
      restore = null;
      if (next) {
        if (!mem.before) mem.before = rig?.view() ?? null;
        setCloseUp();
        focusOn(stage.brocarioMeshes.get(next));
        return;
      }
      if (!wasOpen || !mem.before) return;
      // saiu do brocário: a vista de antes volta, se ninguém abriu gaveta ou caixa no meio
      restore = setTimeout(() => {
        restore = null;
        if (open || !mem.before || stage.state?.drawerOpen || stage.state?.boxOpen) return;
        focusRef?.current(mem.before.x, mem.before.z, mem.before.radius, mem.before.angle);
        mem.before = null;
        setCloseUp();
      }, restoreDelay);
    },
    update(dt) {
      for (const [id, g] of stage.brocarioMeshes || []) {
        const lid = g.userData.lid;
        if (!lid) continue;
        const to = id === open ? 1 : 0;
        const from = g.userData.lidK ?? 0;
        if (from === to) continue;
        const k = stage.reducedMotion ? to : to > from ? Math.min(1, from + dt / seconds) : Math.max(0, from - dt / seconds);
        g.userData.lidK = k;
        lid.rotation.x = -THREE.MathUtils.degToRad(DEG) * (1 - Math.pow(1 - k, 3));
      }
    },
    dispose() {
      clearTimeout(restore);
      open = null;
    },
  };
}
