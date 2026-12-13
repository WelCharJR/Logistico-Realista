import * as THREE from "three";
import { MOTION, createTween, valueAt, retarget } from "../motion/hoverMotion.js";
import { createSlosh, sloshAtRest, stepSlosh } from "../motion/sloshMotion.js";
import { INSIDE, PILE_PIVOT, leanLimits } from "./binModel.js";
import { addLoose, looseSettled, removeLoose, stepLooseAll } from "./loosePieces.js";

// Inclina o monte de peças da caixa (lean: topo vai para a frente por altura), a partir de um pouco
// acima do fundo (PILE_PIVOT): as peças de baixo quase não saem do lugar. lean 0 devolve a matriz normal.
const shear = new THREE.Matrix4();
function leanContents(bin, lean) {
  const contents = bin.userData.contents;
  if (!contents) return;
  if (!lean) return (contents.matrixAutoUpdate = true), contents.updateMatrix();
  contents.matrixAutoUpdate = false;
  contents.updateMatrix(); // altura do monte (quantidade) muda por fora: parte da matriz normal
  shear.set(1, 0, 0, 0, 0, 1, 0, 0, 0, lean, 1, -lean * (INSIDE.floor + PILE_PIVOT), 0, 0, 0, 1);
  contents.matrix.premultiply(shear);
  contents.matrixWorldNeedsUpdate = true;
}
// quanto o monte desta caixa pode inclinar sem peça furar a caixa (sem monte: o padrão)
const limitsOf = (bin) => (bin.userData.contents?.geometry?.attributes?.position ? leanLimits(bin.userData.contents.geometry) : undefined);

// Efeito de hover das caixas: a caixa sob o mouse desliza para frente; o monte de peças dentro dela tem inércia (sloshMotion.js): fica para trás, balança e assenta; e
// algumas peças soltas em cima dele deslizam, batem nas paredes e quicam (loosePieces.js).
//   hover(bin | null, now)  -> define qual caixa está sob o mouse (now em ms, como o rAF)
//   open(bin | null, now)   -> abre uma caixa (clique): sai mais, sobe e inclina; null fecha
//   opened()                -> caixa aberta agora (ou null)
//   update(now)             -> chamado a cada frame: move as caixas e as peças
//   dispose()               -> remove tudo da cena e devolve as caixas à posição original
// `enabled: false` (telas de toque) desliga só o hover; abrir continua funcionando.
// `bin` é o grupo criado em buildKanban (userData.kanbanId / userData.slotId).
export function createHoverFx(
  scene,
  { isFilled = () => true, reducedMotion = false, enabled = true, rand = Math.random } = {},
) {
  const distance = reducedMotion ? MOTION.reducedPullDistance : MOTION.pullDistance;
  const openDistance = reducedMotion ? MOTION.reducedOpenDistance : MOTION.openDistance;
  const openTilt = reducedMotion ? 0 : MOTION.openTilt;
  // caixa -> { tween (hover), openTween, base, baseY, baseRx }  (só enquanto está fora do repouso)
  const bins = new Map();
  let current = null;
  let openBin = null;
  let last = null;
  const stateOf = (bin) => {
    let state = bins.get(bin);
    if (!state) {
      state = { tween: createTween(0), openTween: createTween(0), base: bin.position.z, baseY: bin.position.y, baseRx: bin.rotation.x, slosh: createSlosh() };
      state.loose = reducedMotion ? null : addLoose(bin, rand);
      bins.set(bin, state);
    }
    return state;
  };

  return {
    hover(bin, now) {
      if (!enabled || bin === current) return;
      if (bin && !isFilled(bin.userData.kanbanId, bin.userData.slotId)) bin = null;
      if (bin === current) return;
      const leaving = bins.get(current);
      if (leaving) retarget(leaving.tween, 0, now, MOTION.pullMs);
      current = bin;
      if (!bin) return;
      retarget(stateOf(bin).tween, 1, now, MOTION.pullMs);
    },

    open(bin, now) {
      if (bin === openBin) return;
      const closing = bins.get(openBin);
      if (closing) retarget(closing.openTween, 0, now, MOTION.openMs);
      openBin = bin || null;
      if (!openBin) return;
      retarget(stateOf(openBin).openTween, 1, now, MOTION.openMs);
    },

    opened: () => openBin,

    update(now) {
      const dt = last === null ? 0 : Math.min(MOTION.maxDt, Math.max(0, (now - last) / 1000));
      last = now;
      for (const [bin, state] of bins) {
        const v = valueAt(state.tween, now);
        const o = valueAt(state.openTween, now);
        const direction = bin.userData.pullDirection || 1;
        // A caixa fica na maior das duas puxadas: passar o mouse numa caixa aberta não a recolhe.
        bin.position.z = state.base + Math.max(v * distance, o * openDistance) * direction;
        bin.position.y = state.baseY + o * MOTION.openLift;
        // Caixas do verso estão giradas 180°: o sinal mantém a frente de cada uma inclinando para baixo.
        bin.rotation.x = state.baseRx + o * openTilt * direction;
        // o monte acompanha com atraso (a frente da caixa é +z local, nas duas faces da estante)
        const limits = limitsOf(bin);
        if (!reducedMotion) leanContents(bin, stepSlosh(state.slosh, (bin.position.z - state.base) * direction, o * openTilt, dt, limits));
        if (state.loose) stepLooseAll(state.loose, { az: state.slosh.a ?? 0, tilt: o * openTilt }, dt, rand);
        if (state.tween.to === 0 && v === 0 && state.openTween.to === 0 && o === 0 && (reducedMotion || (sloshAtRest(state.slosh, 0, limits) && (!state.loose || looseSettled(state.loose))))) {
          bin.position.z = state.base;
          bin.position.y = state.baseY;
          bin.rotation.x = state.baseRx;
          leanContents(bin, 0);
          removeLoose(state.loose);
          bins.delete(bin);
        }
      }
    },

    dispose() {
      for (const [bin, state] of bins) {
        bin.position.z = state.base;
        bin.position.y = state.baseY;
        bin.rotation.x = state.baseRx;
        leanContents(bin, 0);
        removeLoose(state.loose);
      }
      bins.clear();
      current = null;
      openBin = null;
    },
  };
}
