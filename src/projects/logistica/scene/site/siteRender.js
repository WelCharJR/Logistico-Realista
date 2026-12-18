import * as THREE from "three";
import { QUALITY, QUALITY_ORDER, isLevel, pickLevel, readQuality, writeQuality, createFrameMeter } from "./quality.js";
import { createSitePost } from "./sitePost.js";
import { shadowKey } from "./shadowGate.js";

// Desenho do quadro do pátio com pós-processamento e qualidade: aplica o nível (pixelRatio, mapa de
// sombra, sombra das árvores, passos do pós), mede o tempo de quadro e, no automático, troca de
// nível e grava. Acrescenta ao palco: stage.quality, stage.setQuality(nível | "auto"),
// stage.onQuality(cb) → desliga. Redimensionar mede de novo.
const COOLDOWN_MS = 20000;
const STALL_MS = 100; // quadro mais longo que isto é pausa (aba escondida, janela minimizada), não lentidão

const storageOf = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

export function createSiteRender(stage, layer, { post = null, storage = storageOf(), meter: meterOpts } = {}) {
  const { renderer, lights } = stage;
  const fx = post ?? createSitePost(renderer, stage.scene, stage.camera);
  const meter = createFrameMeter(meterOpts);
  const listeners = new Set();
  let quality = readQuality(storage);
  let lastAvg = null;
  let measuring = !layer.ready; // mede só depois dos recursos (texturas e shaders novos pesam)
  // depois de descer por lentidão, só volta a subir após uma espera (que dobra a cada descida):
  // sem isso, um nível no limite ficaria subindo e descendo; com uma trava para sempre, uma
  // lentidão passageira (outra janela, aba em segundo plano) deixava o pátio no padrão de vez
  let waitMs = 0;
  let cooldownMs = COOLDOWN_MS;
  let disposed = false;
  let lastShadow = null; // chave de quem faz sombra no último desenho do mapa (null: desenhar)
  // contexto da placa perdido e restaurado: o mapa de sombra volta vazio, então desenha de novo
  const restored = () => (lastShadow = null);
  renderer.domElement?.addEventListener?.("webglcontextrestored", restored);
  Promise.resolve(layer.ready).then(() => {
    if (disposed) return;
    measuring = true;
    meter.reset();
  });

  const apply = () => {
    const q = QUALITY[quality.level];
    const dpr = globalThis.devicePixelRatio || 1;
    const ratio = q.supersample ? q.pixelRatio : Math.min(dpr, q.pixelRatio);
    renderer.setPixelRatio(ratio);
    fx.setPixelRatio?.(ratio);
    const size = renderer.getSize(new THREE.Vector2());
    fx.setSize(size.x, size.y);
    const { sun } = lights;
    const shadowMap = Math.min(q.shadowMap, renderer.capabilities?.maxTextureSize ?? q.shadowMap);
    if (sun.shadow.mapSize.x !== shadowMap) {
      sun.shadow.mapSize.set(shadowMap, shadowMap);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    layer.setTreeShadows?.(q.treeShadows);
    layer.setGrassBlades?.(q.grassBlades);
    lastShadow = null;
    fx.setLevel(quality.level);
  };
  // árvores com sombra balançam: o mapa muda todo quadro; sem elas, só quando a chave muda
  const gateShadow = () => {
    const map = renderer.shadowMap;
    if (!map || !stage.scene) return;
    map.autoUpdate = QUALITY[quality.level].treeShadows;
    if (map.autoUpdate) return;
    const key = shadowKey(stage.scene, lights.sun);
    if (key !== lastShadow) {
      lastShadow = key;
      map.needsUpdate = true;
    }
  };
  // Grava sempre: a troca do medidor vai com manual: false (a próxima abertura recomeça do alto e
  // mede de novo; readQuality ignora), mas o pátio do hangar lê o nível medido (lastLevel).
  const set = (next) => {
    const changed = next.level !== quality.level;
    quality = { level: next.level, manual: !!next.manual };
    writeQuality(storage, quality);
    apply();
    meter.reset();
    if (changed) listeners.forEach((cb) => cb({ ...quality }));
  };

  Object.defineProperty(stage, "quality", { get: () => ({ ...quality }), configurable: true });
  stage.setQuality = (level) => {
    if (level === "auto") {
      waitMs = 0;
      cooldownMs = COOLDOWN_MS;
      set({ level: "alto", manual: false });
    } else if (isLevel(level)) set({ level, manual: true });
  };
  stage.onQuality = (cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  };
  const baseResize = stage.resize;
  stage.resize = () => {
    baseResize();
    apply();
    meter.reset();
  };
  apply();

  return {
    frame(dtMs) {
      fx.setAoPaused(layer.isDragging?.() ?? false);
      gateShadow();
      fx.render();
      if (!measuring) return;
      if (dtMs > STALL_MS || globalThis.document?.hidden) {
        meter.reset(); // pausa: recomeça a medir quando os quadros voltarem
        return;
      }
      waitMs = Math.max(0, waitMs - dtMs);
      const avg = meter.push(dtMs);
      if (avg === null) return;
      lastAvg = avg;
      if (quality.manual) return meter.reset();
      let level = pickLevel(quality.level, avg);
      const i = (l) => QUALITY_ORDER.indexOf(l);
      if (i(level) < i(quality.level)) {
        waitMs = cooldownMs;
        cooldownMs *= 2;
      } else if (waitMs > 0) level = quality.level;
      if (level !== quality.level) set({ level, manual: false, auto: true });
      else meter.reset(); // continua medindo: a espera acaba ou a cena fica mais leve/pesada
    },
    stats: () => ({ level: quality.level, avgMs: lastAvg }),
    dispose() {
      disposed = true;
      renderer.domElement?.removeEventListener?.("webglcontextrestored", restored);
      listeners.clear();
      fx.dispose();
    },
  };
}
