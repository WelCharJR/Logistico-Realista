import * as THREE from "three";
import { QUALITY, pickLevel, readQuality, writeQuality, createFrameMeter } from "./quality.js";
import { createSitePost } from "./sitePost.js";

// Desenho do quadro do pátio com pós-processamento e qualidade: aplica o nível (pixelRatio, mapa de
// sombra, sombra das árvores, passos do pós), mede o tempo de quadro e, no automático, troca de
// nível e grava. Acrescenta ao palco: stage.quality, stage.setQuality(nível | "auto"),
// stage.onQuality(cb) → desliga. Redimensionar mede de novo.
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

  const apply = () => {
    const q = QUALITY[quality.level];
    renderer.setPixelRatio(q.pixelRatio);
    fx.setPixelRatio?.(q.pixelRatio);
    const size = renderer.getSize(new THREE.Vector2());
    fx.setSize(size.x, size.y);
    const { sun } = lights;
    if (sun.shadow.mapSize.x !== q.shadowMap) {
      sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    layer.setTreeShadows?.(q.treeShadows);
    fx.setLevel(quality.level);
  };
  const set = (next) => {
    const changed = next.level !== quality.level;
    quality = next;
    writeQuality(storage, quality);
    apply();
    meter.reset();
    if (changed) listeners.forEach((cb) => cb({ ...quality }));
  };

  Object.defineProperty(stage, "quality", { get: () => ({ ...quality }), configurable: true });
  stage.setQuality = (level) => (level === "auto" ? set({ level: "alto", manual: false }) : QUALITY[level] && set({ level, manual: true }));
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
      fx.render();
      const avg = meter.push(dtMs);
      if (avg === null) return;
      lastAvg = avg;
      if (quality.manual) return;
      const level = pickLevel(quality.level, avg);
      if (level !== quality.level) set({ level, manual: false });
    },
    stats: () => ({ level: quality.level, avgMs: lastAvg }),
    dispose() {
      listeners.clear();
      fx.dispose();
    },
  };
}
