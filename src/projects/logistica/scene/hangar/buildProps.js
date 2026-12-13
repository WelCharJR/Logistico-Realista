import * as THREE from "three";
import { COLORS, addBox, disposeTree, mat } from "../core/theme.js";
import { HALL_DEFAULT, hallBounds } from "../../domain/hangar/hallSize.js";
import { dressProp } from "./propModels.js";

// Objetos decorativos (não clicáveis): empilhadeiras, paletes, carregador e árvores.
// Ficam num grupo próprio, fora do raycast, para não interferir na edição do layout.

const wheelGeo = new THREE.CylinderGeometry(1, 1, 1, 20);
wheelGeo.rotateZ(Math.PI / 2);
wheelGeo.userData.shared = true;

function wheel(parent, x, y, z, radius, width) {
  const tire = new THREE.Mesh(wheelGeo, mat(COLORS.rubber, { roughness: 0.85 }));
  tire.scale.set(width, radius, radius);
  tire.position.set(x, y, z);
  tire.castShadow = true;
  parent.add(tire);
  const hub = new THREE.Mesh(wheelGeo, mat("#c9d1dd", { roughness: 0.3, metalness: 0.6 }));
  hub.scale.set(width + 0.02, radius * 0.45, radius * 0.45);
  hub.position.set(x, y, z);
  parent.add(hub);
}

// Empilhadeira. Origem no chão, no centro. O desenho em código (subgrupo "codigo") vira o modelo do
// Blender quando ele carrega; o palete fica.
export function buildForklift({ load = false } = {}) {
  const lift = new THREE.Group();
  const f = new THREE.Group();
  f.name = "codigo";
  lift.add(f);
  const yellow = mat(COLORS.yellow, { roughness: 0.4, metalness: 0.1 });
  const dark = mat("#2e3440", { roughness: 0.5, metalness: 0.4 });
  const seat = mat("#1f2530", { roughness: 0.8 });

  addBox(f, 1.15, 0.75, 1.7, 0, 0.62, -0.1, yellow, { radius: 0.16 });
  addBox(f, 1.1, 0.5, 0.5, 0, 0.75, -0.95, dark, { radius: 0.12 }); // contrapeso
  addBox(f, 0.6, 0.45, 0.5, 0, 1.15, -0.25, seat, { radius: 0.12 });
  [[-0.5, 0.45], [0.5, 0.45], [-0.5, -0.75], [0.5, -0.75]].forEach(([x, z]) => addBox(f, 0.07, 1.25, 0.07, x, 1.6, z, dark, { radius: 0.025 }));
  addBox(f, 1.15, 0.08, 1.35, 0, 2.24, -0.15, dark, { radius: 0.03 });
  // Torre e garfo
  [-0.32, 0.32].forEach((x) => addBox(f, 0.1, 2.1, 0.1, x, 1.15, 0.85, dark, { radius: 0.03 }));
  addBox(f, 0.85, 0.5, 0.06, 0, 0.45, 0.93, dark, { radius: 0.02 });
  [-0.25, 0.25].forEach((x) => addBox(f, 0.1, 0.05, 1.1, x, 0.18, 1.45, mat("#5a6272", { metalness: 0.6, roughness: 0.4 }), { radius: 0.015 }));
  // Luz giratória
  const beacon = addBox(f, 0.14, 0.12, 0.14, 0, 2.34, -0.5, mat("#ffb020", { emissive: "#ff9a00", emissiveIntensity: 0.9 }), { radius: 0.05, cast: false });
  lift.userData.beacon = beacon;
  wheel(f, -0.55, 0.3, 0.45, 0.3, 0.22);
  wheel(f, 0.55, 0.3, 0.45, 0.3, 0.22);
  wheel(f, -0.5, 0.24, -0.8, 0.24, 0.2);
  wheel(f, 0.5, 0.24, -0.8, 0.24, 0.2);
  if (load) {
    const pallet = buildPallet({ layers: 2, cols: 2, rows: 2 });
    pallet.position.set(0, 0.22, 1.5);
    lift.add(pallet);
  }
  dressProp(lift, "empilhadeira", (model) => {
    lift.userData.beacon = model.getObjectByName("beacon") ?? new THREE.Object3D();
  });
  return lift;
}

// Palete de madeira com caixas de papelão (ou carga envolta em filme azul).
export function buildPallet({ cols = 2, rows = 2, layers = 2, wrapped = false, seed = 1 } = {}) {
  const p = new THREE.Group();
  const wood = mat(COLORS.wood, { roughness: 0.8 });
  for (const z of [-0.5, 0, 0.5]) addBox(p, 1.2, 0.1, 0.18, 0, 0.05, z, wood, { radius: 0.02 });
  for (let i = 0; i < 5; i++) addBox(p, 0.2, 0.04, 1.2, -0.48 + i * 0.24, 0.12, 0, wood, { radius: 0.01 });
  if (wrapped) {
    addBox(p, 1.15, 0.95, 1.15, 0, 0.62, 0, mat("#3a63ef", { roughness: 0.25, metalness: 0.1 }), { radius: 0.1 });
    for (let y = 0.3; y < 1.05; y += 0.24) addBox(p, 1.18, 0.03, 1.18, 0, y, 0, mat("#5b7ff5", { roughness: 0.2 }), { radius: 0.02, cast: false });
    return p;
  }
  let n = seed;
  const rand = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
  const bw = 1.15 / cols,
    bd = 1.15 / rows,
    bh = 0.38;
  for (let l = 0; l < layers; l++)
    for (let c = 0; c < cols; c++)
      for (let r = 0; r < rows; r++) {
        if (l === layers - 1 && rand() < 0.18) continue;
        const shade = rand() < 0.5 ? COLORS.cardboard : COLORS.cardboardDark;
        const x = -0.575 + bw * (c + 0.5),
          z = -0.575 + bd * (r + 0.5),
          y = 0.14 + bh / 2 + l * bh;
        addBox(p, bw - 0.03, bh - 0.02, bd - 0.03, x, y, z, mat(shade, { roughness: 0.85 }), { radius: 0.03 });
        addBox(p, bw - 0.02, 0.012, 0.08, x, y + bh / 2 - 0.004, z, mat("#e8d3a8", { roughness: 0.6 }), { radius: 0.004, cast: false });
      }
  return p;
}

function buildCharger() {
  const charger = new THREE.Group();
  const c = new THREE.Group();
  c.name = "codigo";
  charger.add(c);
  addBox(c, 0.7, 1.6, 0.45, 0, 0.8, 0, mat("#f4f6fa", { roughness: 0.4 }), { radius: 0.1 });
  addBox(c, 0.5, 0.35, 0.04, 0, 1.2, 0.23, mat("#1d2433", { roughness: 0.2 }), { radius: 0.04, cast: false });
  addBox(c, 0.5, 0.06, 0.05, 0, 1.45, 0.23, mat(COLORS.green, { emissive: COLORS.green, emissiveIntensity: 0.8 }), { radius: 0.02, cast: false });
  addBox(c, 0.8, 0.1, 0.55, 0, 0.05, 0, mat(COLORS.blue), { radius: 0.03 });
  dressProp(charger, "carregador");
  return charger;
}

function buildTree(scale = 1) {
  const t = new THREE.Group();
  addBox(t, 0.22, 1.2, 0.22, 0, 0.6, 0, mat("#9c7a55", { roughness: 0.9 }), { radius: 0.05 });
  const leaf = mat(COLORS.leaf, { roughness: 0.9, flatShading: true });
  [[0, 1.9, 0, 0.95], [0.25, 2.55, 0.1, 0.7]].forEach(([x, y, z, r]) => {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leaf);
    crown.position.set(x, y, z);
    crown.castShadow = true;
    t.add(crown);
  });
  t.scale.setScalar(scale);
  return t;
}

// Lugar do canto de recarga (5 × 3,6 m encostado numa parede comprida, de preferência na frente à
// esquerda) e da faixa da empilhadeira que circula (ao longo do fundo), fora de keepOut.
const hit = (a, list) => list.some((b) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ);
export function propSpots(bounds, keepOut = []) {
  const { minX, maxX, minZ, maxZ } = bounds;
  let charger = null;
  for (const wall of ["front", "back"]) {
    for (let x = minX + 6; x + 5 <= maxX - 6 && !charger; x += 1) {
      const z0 = wall === "front" ? maxZ - 4.6 : minZ + 1;
      const zone = { minX: x, maxX: x + 5, minZ: z0, maxZ: z0 + 3.6 };
      if (!hit(zone, keepOut)) charger = { ...zone, wall };
    }
    if (charger) break;
  }
  // faixa: 2,6 m além do que ocupa o fundo (salas e escadas), dentro do hangar
  const backReach = Math.max(minZ + 6, ...keepOut.filter((r) => r.minZ <= minZ + 1e-6 && r.maxX > minX + 5 && r.minX < maxX - 5).map((r) => r.maxZ));
  const laneZ = backReach + 2.6;
  const lane = laneZ < maxZ - 8 ? { from: minX + 6, to: maxX - 6, z: laneZ } : null;
  return { charger, lane };
}

export function buildProps(scene, { reducedMotion = false, bounds = hallBounds(HALL_DEFAULT), keepOut = [] } = {}) {
  const props = new THREE.Group();
  props.userData.decor = true;
  scene.add(props);
  const { minX, maxX, minZ, maxZ } = bounds;

  // Lado de fora: árvores
  [[minX - 4, minZ + 8, 1.2], [minX - 5, minZ + 20, 1], [minX - 4, maxZ - 12, 1.3], [minX - 3, maxZ + 8, 1.1], [minX + 18, maxZ + 13, 1.2], [maxX - 24, maxZ + 12.5, 1], [maxX + 4, maxZ + 4, 1.3], [maxX + 5, maxZ - 28, 1.1], [maxX + 4, minZ + 4, 1]].forEach(([x, z, s]) => {
    const tree = buildTree(s);
    tree.position.set(x, -0.2, z);
    props.add(tree);
  });

  // Dentro: canto de recarga e empilhadeiras, refeitos quando as salas mudam (relayout)
  let inside = null;
  let mover = null;
  let lane = null;
  const lifts = [];
  const relayout = (out) => {
    if (inside) {
      props.remove(inside);
      disposeTree(inside);
    }
    inside = new THREE.Group();
    props.add(inside);
    lifts.length = 0;
    const spots = propSpots(bounds, out);
    if (spots.charger) {
      const c = spots.charger;
      const zone = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.6), new THREE.MeshBasicMaterial({ color: "#bfe7cf", transparent: true, opacity: 0.75, depthWrite: false }));
      zone.rotation.x = -Math.PI / 2;
      zone.position.set(c.minX + 2.5, 0.012, (c.minZ + c.maxZ) / 2);
      inside.add(zone);
      const charger = buildCharger();
      charger.position.set(c.minX + 0.4, 0, c.wall === "front" ? c.maxZ - 0.4 : c.minZ + 0.4);
      inside.add(charger);
      const charging = buildForklift();
      charging.position.set(c.minX + 2.6, 0, (c.minZ + c.maxZ) / 2);
      charging.rotation.y = -Math.PI / 2;
      inside.add(charging);
      lifts.push(charging);
    }
    lane = spots.lane && { ...spots.lane, travel: Math.max(10, (spots.lane.to - spots.lane.from) / 2.4), turn: 3 };
    mover = lane ? buildForklift({ load: true }) : null;
    if (mover) {
      inside.add(mover);
      lifts.push(mover);
    }
    inside.traverse((o) => o.isMesh && (o.receiveShadow = true));
  };
  relayout(keepOut);

  props.traverse((o) => {
    if (o.isMesh) o.receiveShadow = true;
  });

  const smooth = (t) => t * t * (3 - 2 * t);
  return {
    group: props,
    relayout,
    update(time) {
      const t = time / 1000;
      lifts.forEach((lift, i) => {
        lift.userData.beacon.visible = Math.sin(t * 6 + i) > -0.2;
      });
      if (!mover) return;
      mover.position.z = lane.z;
      if (reducedMotion) {
        mover.position.x = lane.from;
        mover.rotation.y = Math.PI / 2;
        return;
      }
      // ciclo: ida, giro, volta, giro
      const cycle = 2 * (lane.travel + lane.turn);
      const c = t % cycle;
      const leg = lane.travel + lane.turn;
      const back = c >= leg;
      const local = back ? c - leg : c;
      const [a, b] = back ? [lane.to, lane.from] : [lane.from, lane.to];
      const heading = back ? -Math.PI / 2 : Math.PI / 2;
      if (local < lane.travel) {
        mover.position.x = a + (b - a) * smooth(local / lane.travel);
        mover.rotation.y = heading;
      } else {
        mover.position.x = b;
        mover.rotation.y = heading + Math.PI * smooth((local - lane.travel) / lane.turn);
      }
    },
  };
}
