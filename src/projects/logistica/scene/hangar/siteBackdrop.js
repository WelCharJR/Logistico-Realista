import * as THREE from "three";
import { createSiteLayer } from "../site/createSiteLayer.js";
import { toLocal } from "../../domain/factory/pose.js";
import { QUALITY, lastLevel } from "../site/quality.js";

const storageOf = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

// Pátio em volta do hangar: gramado, cascas dos outros prédios e selos, montados num grupo com a
// pose inversa do hangar ativo. Assim o interior continua na origem (o código do hangar não muda)
// e o resto da fábrica aparece onde está no pátio. Fica fora dos raios do hangar (estantes, áreas,
// chão): só o duplo clique pergunta, por pick(), qual outro prédio está sob o mouse.
export function placeSiteRoot(root, building) {
  const origin = toLocal(building, { x: 0, z: 0 });
  root.position.set(origin.x, 0, origin.z);
  root.rotation.y = -THREE.MathUtils.degToRad(building.rotation || 0);
  root.updateMatrixWorld(true);
}

const TREE_DETAIL_M = 45; // além da parede do hangar

const shown = (o) => {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};

// assets / reducedMotion: os mesmos do pátio (texturas, árvores de verdade, vento), para a vista de
// fora do hangar não voltar ao visual antigo. O céu do hangar continua o dele (o dia e noite mexe nele).
// storage: de onde sai o último nível do pátio (liga as folhas de grama nos níveis Alto e Ultra).
export function createSiteBackdrop(scene, factory, activeId, { assets = null, reducedMotion = false, storage = storageOf() } = {}) {
  const root = new THREE.Group();
  root.name = "site-backdrop";
  scene.add(root);
  // De dentro do hangar o pátio é pano de fundo: árvore de verdade só perto do hangar; as de longe
  // (pontinhos na tela) ficam na simples. Eram ~9 milhões de triângulos por quadro.
  const active = factory?.buildings?.find((b) => b.id === activeId);
  const near = active ? Math.max(active.width || 0, active.depth || 0) / 2 + TREE_DETAIL_M : Infinity;
  const treeDetail = active ? (p) => Math.hypot(p.x - (active.x || 0), p.z - (active.z || 0)) < near : null;
  const layer = createSiteLayer(root, factory, { assets, reducedMotion, treeDetail });
  layer.setHidden(activeId, true);
  layer.setGrassBlades(QUALITY[lastLevel(storage)].grassBlades);
  const place = (f) => {
    const active = f.buildings.find((b) => b.id === activeId);
    if (active) placeSiteRoot(root, active);
  };
  place(factory);
  return {
    root,
    layer,
    // Fábrica nova (o tamanho ou a pose do ativo podem ter mudado): reposiciona sem recriar o palco.
    sync(next) {
      layer.sync(next);
      place(next);
    },
    // Id do outro prédio sob o raio (o ativo está escondido e não conta). occluders: o que fica na
    // frente e tapa o clique (as paredes do hangar ativo).
    pick(raycaster, occluders = []) {
      const shells = layer.shells().filter((g) => g.visible);
      const hits = raycaster.intersectObjects([...shells, ...occluders], true);
      let o = hits.find((h) => shown(h.object))?.object; // o raio do three não olha `visible`
      while (o && o.userData.buildingId === undefined && o.parent) o = o.parent;
      return o?.userData.buildingId ?? null;
    },
    update: (camera, viewportHeight, dt = 0) => layer.update(camera, viewportHeight, dt),
    dispose() {
      layer.dispose();
      scene.remove(root);
    },
  };
}
