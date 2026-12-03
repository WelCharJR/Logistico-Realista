import * as THREE from "three";
import { QUALITY, QUALITY_ORDER, isLevel, pickLevel, readQuality, writeQuality, createFrameMeter } from "./quality.js";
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
  let measuring = !layer.ready; // mede só depois dos recursos (texturas e shaders novos pesam)
  let droppedOnce = false; // depois de descer por lentidão, não sobe de novo nesta abertura
  let disposed = false;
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
    fx.setLevel(quality.level);
  };
  // auto: troca feita pelo medidor (não é gravada; só a escolha da pessoa vale entre aberturas)
  const set = ({ auto = false, ...next }) => {
    const changed = next.level !== quality.level;
    quality = next;
    if (!auto) writeQuality(storage, quality);
    apply();
    meter.reset();
    if (changed) listeners.forEach((cb) => cb({ ...quality }));
  };

  Object.defineProperty(stage, "quality", { get: () => ({ ...quality }), configurable: true });
  stage.setQuality = (level) => {
    if (level === "auto") {
      droppedOnce = false;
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
      fx.render();
      if (!measuring) return;
      const avg = meter.push(dtMs);
      if (avg === null) return;
      lastAvg = avg;
      if (quality.manual) return;
      let level = pickLevel(quality.level, avg);
      const i = (l) => QUALITY_ORDER.indexOf(l);
      if (i(level) < i(quality.level)) droppedOnce = true;
      else if (droppedOnce) level = quality.level;
      if (level !== quality.level) set({ level, manual: false, auto: true });
    },
    stats: () => ({ level: quality.level, avgMs: lastAvg }),
    dispose() {
      disposed = true;
      listeners.clear();
      fx.dispose();
    },
  };
}
