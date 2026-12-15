import * as THREE from "three";
import { BOARD } from "../../domain/tools/cabinet.js";
import { boardSpots } from "../../domain/tools/drawerLayout.js";
import { isSetCase } from "../../domain/tools/rivetSets.js";
import { disposeTree } from "../core/theme.js";
import { fitScale } from "../tools/toolFit.js";
import { SILHOUETTE, toolSilhouette } from "../tools/toolSilhouette.js";
import { dressStampCase } from "../tools/stampCase.js";
import { loadStampModels } from "../tools/stampModels.js";
import { boardModel, loadBoardModels } from "./buildBoard.js";

// Ferramentas do quadro, sempre à vista (não só com o quadro aberto): em cada área (buildBoard.js),
// a sombra escura no formato da ferramenta (toolSilhouette), os ganchos embaixo dela que a seguram
// naquela posição e o modelo pendurado na frente. Na prateleira a ferramenta fica deitada sobre a
// sombra. A que está fora deixa só a sombra (e os ganchos) vazios.
// fillBoard(group, cabinet, models): refaz o conteúdo (o anterior sai quando o novo fica pronto).

export const HANG = { off: 0.012, hook: 0.05, lift: 0.02 }; // folga da ferramenta ao quadro, gancho, subida no mouse
// a sombra passa um pouco da ferramenta: com ela no lugar aparece a borda escura em volta
const OUTLINE = { ...SILHOUETTE, cell: 0.002, clearance: 0.009 };
const SHADOW = "#2b2f36";
const shadowMaterial = new THREE.MeshStandardMaterial({ color: SHADOW, roughness: 0.9 });
shadowMaterial.userData.shared = true;
const hookMaterial = new THREE.MeshStandardMaterial({ color: "#a9b0b8", roughness: 0.35, metalness: 0.8 });
hookMaterial.userData.shared = true;
const hookGeometry = (() => {
  const g = new THREE.CylinderGeometry(0.002, 0.002, HANG.hook, 6);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, HANG.hook / 2);
  g.userData.shared = true;
  return g;
})();

// gancho do Blender (gancho.glb) ou um pino de código; origem na face do quadro, saindo em +z
const hook = () => boardModel("gancho") ?? new THREE.Mesh(hookGeometry, hookMaterial);

// sombra no plano da área: (x, y) = (s.x + px, yc − pz) no quadro; deitada (rotation −90°) na prateleira
function shadow(poly, s, onFace, yc) {
  const shape = new THREE.Shape();
  const pts = poly ?? [[-s.w / 2, -s.d / 2], [s.w / 2, -s.d / 2], [s.w / 2, s.d / 2], [-s.w / 2, s.d / 2]];
  pts.forEach(([x, z], k) => (k ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), shadowMaterial);
  if (onFace) mesh.position.set(s.x, yc, 0.0015);
  else (mesh.rotation.x = -Math.PI / 2), mesh.position.set(s.x, 0.0015, s.z);
  mesh.receiveShadow = true;
  return mesh;
}

// ganchos embaixo da sombra (2, ou 3 nas compridas), no ponto mais baixo do contorno em cada x
function hooks(poly, s, yc) {
  const xs = s.w > 0.28 ? [-0.36, 0, 0.36] : [-0.28, 0.28];
  return xs.map((f) => {
    const hx = f * s.w;
    const near = (poly ?? []).filter(([x]) => Math.abs(x - hx) < 0.012);
    const low = near.length ? Math.max(...near.map(([, z]) => z)) : s.d / 2;
    const h = hook();
    h.position.set(s.x + hx, yc - low - 0.003, 0);
    return h;
  });
}

const gens = new WeakMap();
export function fillBoard(group, cabinet, models) {
  const gen = (gens.get(group) ?? 0) + 1;
  gens.set(group, gen);
  const areas = group.userData.drawers.map((area) => {
    const data = cabinet.drawers.find((d) => d.id === area.userData.drawerId);
    const spots = data ? boardSpots(data).spots : [];
    return { area, items: spots.map((s) => ({ s, t: data.tools.find((x) => x.id === s.toolId) })).filter((x) => x.t) };
  });
  const all = areas.flatMap((a) => a.items);
  const stamps = all.some(({ t }) => isSetCase(t.type)) ? loadStampModels().catch(() => {}) : null;
  return Promise.all([loadBoardModels(), stamps, ...all.map(({ t }) => models.get(t.type).catch(() => null))]).then(([, , ...loaded]) => {
    if (gens.get(group) !== gen) return false; // chegou outro pedido depois
    let k = 0;
    for (const { area, items } of areas) {
      const onFace = area.userData.drawerId === "quadro";
      const content = new THREE.Group();
      content.name = "conteudo";
      for (const { s, t } of items) {
        const model = loaded[k++];
        const yc = onFace ? BOARD.area.quadro.d / 2 - s.z : 0; // primeira fileira (z de trás) em cima
        const scale = model && fitScale(model.userData.natural, s);
        const poly = model ? toolSilhouette(model, scale, OUTLINE) : null;
        const parts = [shadow(poly, s, onFace, yc), ...(onFace ? hooks(poly, s, yc) : [])];
        if (model && !t.out) {
          const holder = new THREE.Group();
          holder.add(model);
          holder.scale.set(...scale);
          if (isSetCase(t.type)) holder.userData.lid = dressStampCase(model, t);
          const pivot = new THREE.Group();
          pivot.add(holder);
          // na face: a espessura (y do modelo) sai do quadro e o fundo (z) desce pelo quadro
          if (onFace) (pivot.rotation.x = Math.PI / 2), pivot.position.set(s.x, yc, HANG.off);
          else pivot.position.set(s.x, 0.002, s.z);
          pivot.userData.toolModel = true;
          pivot.userData.base = pivot.position.clone();
          pivot.userData.lid = holder.userData.lid;
          parts.push(pivot);
        }
        for (const p of parts) {
          p.traverse((o) => {
            o.userData.toolId = t.id;
            if (o.isMesh) o.castShadow = true;
          });
          content.add(p);
        }
      }
      const old = area.getObjectByName("conteudo");
      if (old) area.remove(old), disposeTree(old);
      area.add(content);
    }
    return true;
  });
}
