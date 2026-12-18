import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { QUALITY } from "./quality.js";
import { OVERLAY_LAYER } from "./overlayLayer.js";

export { OVERLAY_LAYER };

// Passada da sobreposição: desenha por cima do que já está na tela, sem limpar e sem o fundo do
// céu (o RenderPass desenha o fundo mesmo sem limpar, o que cobriria a cena inteira).
export class OverlayPass extends RenderPass {
  constructor(scene, camera) {
    super(scene, camera);
    this.clear = false;
    // o último quad do pós (Output/SMAA) grava profundidade 0 na tela inteira: sem limpar, toda marca
    // com teste de profundidade sumiria (anel de seleção, volume do arrasto, rascunho de rua)
    this.clearDepth = true;
  }

  render(renderer, writeBuffer, readBuffer, ...rest) {
    const { background } = this.scene;
    this.scene.background = null;
    try {
      super.render(renderer, writeBuffer, readBuffer, ...rest);
    } finally {
      this.scene.background = background;
    }
  }
}

// O GTAO redesenha a cena com um material de normal próprio: o que só existe pelo próprio shader
// (folhas de grama, espalhadas no vertex shader) sairia errado lá. Quem tem userData.noAO fica de
// fora desse passo; cache = lista do GTAO que ele mesmo torna visível de novo depois.
export function hideFromAO(scene, cache) {
  scene.traverse((o) => {
    if (o.userData.noAO && o.visible) {
      o.visible = false;
      cache.push(o);
    }
  });
}

class SiteGTAOPass extends GTAOPass {
  _overrideVisibility() {
    super._overrideVisibility();
    hideFromAO(this.scene, this._visibilityCache);
  }
}

// Sombra de contato em escala de pátio (metros): raio de alguns metros nos cantos dos prédios.
const GTAO = { radius: 4, distanceExponent: 1.5, thickness: 4, scale: 1, samples: 16, distanceFallOff: 1 };

// Passos: cena (sem a sobreposição) → GTAO → saída (tom AgX e sRGB) → SMAA (sobre a imagem já em
// sRGB). Depois, fora do composer, a sobreposição direto na tela: sem GTAO por cima e sem tom de
// cor (os selos mantêm as cores exatas). Ela não tem a profundidade da cena (aceito no design).
function defaultPasses(renderer, scene, camera, overlayCamera) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const render = new RenderPass(scene, camera);
  const gtao = new SiteGTAOPass(scene, camera, size.x, size.y);
  gtao.updateGtaoMaterial(GTAO);
  const overlay = new OverlayPass(scene, overlayCamera);
  const output = new OutputPass();
  const smaa = new SMAAPass();
  return { render, gtao, overlay, output, smaa };
}

export function createSitePost(renderer, scene, camera, { makeComposer = (r) => new EffectComposer(r), makePasses = defaultPasses } = {}) {
  camera.layers.disable(OVERLAY_LAYER);
  const overlayCamera = new THREE.PerspectiveCamera();
  const composer = makeComposer(renderer);
  const p = makePasses(renderer, scene, camera, overlayCamera);
  [p.render, p.gtao, p.output, p.smaa].forEach((x) => composer.addPass(x));
  p.overlay.renderToScreen = true;
  let level = "alto";
  let paused = false;
  const apply = () => {
    p.gtao.enabled = QUALITY[level].ao && !paused;
    p.smaa.enabled = QUALITY[level].smaa;
  };
  apply();

  return {
    render() {
      overlayCamera.copy(camera);
      overlayCamera.layers.set(OVERLAY_LAYER);
      composer.render();
      p.overlay.render(renderer, null, null);
    },
    setSize(w, h) {
      composer.setSize(w, h);
    },
    setPixelRatio(r) {
      composer.setPixelRatio?.(r);
    },
    setLevel(next) {
      if (QUALITY[next]) level = next;
      apply();
    },
    setAoPaused(v) {
      paused = !!v;
      apply();
    },
    dispose() {
      for (const x of Object.values(p)) x.dispose?.();
      composer.dispose();
    },
  };
}
