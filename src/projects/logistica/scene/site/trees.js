import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { treeSpots } from "./treeSpots.js";

// Árvores do pátio: uma malha instanciada (uma chamada de desenho, mais a da sombra), com tronco e copa
// facetada, tamanho e tom variando um pouco de uma para outra.
const TRUNK = "#7a5a3e";
const LEAVES = "#5f8f45";

function paint(g, color) {
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}

export function treeGeometry() {
  const trunk = paint(new THREE.CylinderGeometry(0.25, 0.35, 2.6, 6).translate(0, 1.3, 0), TRUNK);
  const crown = paint(new THREE.IcosahedronGeometry(2.6, 0).scale(1, 1.2, 1).translate(0, 4.6, 0), LEAVES);
  const merged = mergeGeometries([trunk.toNonIndexed(), crown.toNonIndexed()]);
  merged.computeVertexNormals();
  return merged;
}

export function createTrees(parent) {
  const geometry = treeGeometry();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  let mesh = null;
  let key = null;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();

  const clear = () => {
    if (!mesh) return;
    mesh.removeFromParent();
    mesh.dispose();
    mesh = null;
  };

  return {
    get mesh() {
      return mesh;
    },
    // Refaz só quando prédios ou terreno mudaram (mover um prédio muda onde cabem árvores).
    sync(factory) {
      const next = factory?.buildings && factory?.site ? [factory.buildings, factory.site.surfaces] : null;
      if (next && key && next[0] === key[0] && next[1] === key[1]) return;
      key = next;
      clear();
      const spots = factory ? treeSpots(factory) : [];
      if (!spots.length) return;
      mesh = new THREE.InstancedMesh(geometry, material, spots.length);
      mesh.name = "trees";
      mesh.castShadow = true;
      mesh.userData.decor = true;
      spots.forEach((p, i) => {
        q.setFromAxisAngle(up, p.tint * Math.PI * 2);
        m.compose(new THREE.Vector3(p.x, 0, p.z), q, new THREE.Vector3(p.scale, p.scale, p.scale));
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, tint.setScalar(0.85 + p.tint * 0.3));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      parent.add(mesh);
    },
    dispose() {
      clear();
      geometry.dispose();
      material.dispose();
    },
  };
}
