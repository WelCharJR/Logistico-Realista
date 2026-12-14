import * as THREE from "three";
import { BROCARIO, holeAt, holeSpot } from "../../domain/tools/brocario.js";
import { INSERT_TOP } from "./buildBrocario.js";

// Broca que "dá uma levantada" no furo: a do furo sob o mouse e a do furo escolhido (cartão ou
// busca) sobem um pouco, como quem puxa a broca para ler; ao sair, voltam a assentar.
//   hover(raycaster): o mouse passou pela cena (raio já mirado do mouse);
//   select(brocarioId, holeId): furo escolhido no cartão (ou o que o mouse está em cima na lista);
//   update(dt): anima, a cada quadro; com a câmera andando e o mouse parado, refaz o hover.
// O que estiver na frente (estante, armário, outro brocário) tapa: a broca de trás não sobe.
export const LIFT = 0.015; // 15 mm: a mais alta (BIT_MAX) fica 18 mm abaixo do vidro com a tampa fechada
const SECONDS = 0.18;
const GRAB = 0.005; // 5 mm em volta do eixo da broca contam como "em cima dela"
// Marca do furo escolhido: anel em volta do furo e um pino apontando para ele, logo acima da ponta
// da broca (ou do forro, com o furo vazio), balançando devagar. Visível de longe, na vista do celular.
const MARK = { inner: 0.012, outer: 0.019, pin: 0.014, pinH: 0.03, gap: 0.012, color: "#1d7bf2" };
const BOB = { m: 0.006, s: 1.1 }; // o pino sobe e desce 6 mm, uma volta a cada 1,1 s (como o dos estampos)

function createMark() {
  const look = () => new THREE.MeshBasicMaterial({ color: MARK.color, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
  const mark = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(MARK.inner, MARK.outer, 40), look());
  ring.rotation.x = -Math.PI / 2;
  const pin = new THREE.Mesh(new THREE.ConeGeometry(MARK.pin / 2, MARK.pinH, 20), look());
  pin.rotation.x = Math.PI; // ponta para baixo
  for (const m of [ring, pin]) {
    m.renderOrder = 3;
    m.raycast = () => {};
    mark.add(m);
  }
  mark.userData.pin = pin;
  mark.visible = false;
  return mark;
}

// canHover(): a entrada aceita hover agora (botão solto); senão a câmera andando não levanta nada.
export function createBitLift(stage, { canHover = () => true } = {}) {
  let hovered = null; // { id, hole }
  let selected = null;
  const mark = createMark();
  // põe a marca no furo escolhido (a caixa pode ter sido refeita: a marca muda de grupo junto);
  // o pino acompanha a broca, que sobe um pouco ao ser escolhida
  let bobT = 0; // relógio do balanço do pino
  const placeMark = () => {
    const g = selected && stage.brocarioMeshes?.get(selected.id);
    if (!g) return (mark.visible = false);
    if (mark.parent !== g) g.add(mark);
    const s = holeSpot(selected.hole, g.userData.cols, g.userData.rows ?? BROCARIO.rows);
    const base = INSERT_TOP + s.y + 0.0022;
    mark.position.set(s.x, base, s.z);
    const bit = g.userData.bits?.get(selected.hole);
    const tip = bit ? bit.position.y + (bit.userData.height || 0) - base : 0;
    const bob = stage.reducedMotion ? 0 : BOB.m * (0.5 + 0.5 * Math.sin((bobT / BOB.s) * Math.PI * 2));
    mark.userData.pin.position.y = tip + MARK.gap + MARK.pinH / 2 + bob;
    mark.visible = true;
  };
  const toLocal = new THREE.Matrix4();
  const ray = new THREE.Ray();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -INSERT_TOP);
  const at = new THREE.Vector3();
  const clear = () => (hovered = null);
  // último ponto do mouse na tela (-1..1) e a câmera de quando o hover foi feito
  const pointer = new THREE.Vector2();
  let hasPointer = false;
  const seen = new THREE.Matrix4();
  const own = new THREE.Raycaster();
  // Mouse fora da tela: a broca assenta. A entrada ainda chama hover() ao sair (com o raio antigo),
  // então hover fica surdo até o mouse voltar a mexer na tela.
  let out = false;
  const leave = () => ((out = true), clear());
  const back = (e) => {
    out = false;
    if (e?.buttons) return (hasPointer = false); // arrastando (girar a câmera): sem hover
    const r = el?.getBoundingClientRect?.();
    if (!r?.width || !r.height || e?.clientX == null) return;
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    hasPointer = true;
  };
  const el = stage.renderer?.domElement;
  el?.addEventListener("pointerleave", leave);
  el?.addEventListener("pointermove", back);

  const ownerOf = (o) => {
    while (o && o.userData?.kind !== "brocario") o = o.parent;
    return o;
  };

  // A broca em pé não recebe raio (o clique é da caixa): o mouse "pega" a broca pela distância do
  // raio até o eixo dela (base → ponta), a mais perto da câmera.
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const onRay = new THREE.Vector3();
  // Peças que tapam a vista: estantes (as esmaecidas não), armários, salas e os outros brocários.
  const blockers = (owner) => [
    ...[...(stage.kanbanMeshes?.values() || [])].filter((g) => (g.userData.fadeGoal ?? 1) === 1),
    ...(stage.cabinetMeshes?.values() || []),
    ...(stage.pescadorMeshes?.values() || []),
    ...(stage.roomMeshes?.values() || []),
    ...[...(stage.brocarioMeshes?.values() || [])].filter((g) => g !== owner),
  ];
  const shown = (o) => {
    for (; o; o = o.parent) if (o.visible === false) return false;
    return true;
  };
  const solid = (m) => !(m?.transparent && (m.opacity ?? 1) < 0.6);
  const hidden = (rc, dist, owner) => {
    const list = blockers(owner);
    if (!list.length || !(dist > 0.002)) return false;
    const far = rc.far;
    rc.far = dist - 0.002;
    try {
      return rc.intersectObjects(list, true).some((h) => shown(h.object) && solid(h.object.material));
    } finally {
      rc.far = far;
    }
  };
  const bitUnder = (r) => {
    let best = null;
    let far = Infinity;
    for (const [id, g] of stage.brocarioMeshes || []) {
      for (const [hole, bit] of g.userData.bits || []) {
        bit.localToWorld(a.set(0, 0, 0));
        bit.localToWorld(b.set(0, bit.userData.height || 0, 0));
        if (r.distanceSqToSegment(a, b, onRay) > GRAB * GRAB) continue;
        const along = onRay.distanceTo(r.origin);
        if (along < far) [far, best] = [along, { id, hole, g }];
      }
    }
    return best && { ...best, far };
  };

  // Forro em degraus: o raio desce e cruza primeiro o degrau mais alto (o de trás); vale o primeiro
  // degrau em que o ponto cai dentro da própria fileira.
  const holeOnSteps = (g) => {
    const rows = g.userData.rows ?? BROCARIO.rows;
    const cols = g.userData.cols;
    for (let r = rows - 1; r >= 0; r--) {
      plane.constant = -(INSERT_TOP + r * BROCARIO.rise);
      const hole = ray.intersectPlane(plane, at) ? holeAt(at.x, at.z, cols, rows) : null;
      if (hole && Math.floor((Number(hole) - 1) / cols) === r) return hole;
    }
    return null;
  };

  const doHover = (raycaster) => {
    if (out) return clear();
    const onBit = bitUnder(raycaster.ray);
    if (onBit) return (hovered = hidden(raycaster, onBit.far, onBit.g) ? null : { id: onBit.id, hole: onBit.hole });
    const meshes = [...(stage.brocarioMeshes?.values() || [])];
    const hit = meshes.length ? raycaster.intersectObjects(meshes, true)[0] : null;
    const g = hit ? ownerOf(hit.object) : null;
    if (!g || hidden(raycaster, hit.distance, g)) return clear();
    // o furo é o do ponto em que o raio cruza o forro (não o vidro da tampa, mais alto)
    ray.copy(raycaster.ray).applyMatrix4(toLocal.copy(g.matrixWorld).invert());
    const hole = holeOnSteps(g);
    hovered = hole && g.userData.bits?.has(hole) ? { id: g.userData.id, hole } : null;
  };

  return {
    hover(raycaster) {
      doHover(raycaster);
      if (stage.camera) seen.copy(stage.camera.matrixWorld);
    },
    select(id, hole) {
      selected = id && hole ? { id, hole } : null;
      placeMark();
    },
    update(dt) {
      bobT += dt;
      if (selected) placeMark();
      // a câmera andou (voo, teclado, zoom) com o mouse parado: o que está sob ele mudou
      const cam = stage.camera;
      if (cam && hasPointer && !out && canHover() && !cam.matrixWorld.equals(seen)) {
        seen.copy(cam.matrixWorld);
        if (stage.raycaster) own.layers.mask = stage.raycaster.layers.mask;
        own.setFromCamera(pointer, cam);
        doHover(own);
      }
      for (const [id, g] of stage.brocarioMeshes || []) {
        for (const [hole, bit] of g.userData.bits || []) {
          const up = (hovered?.id === id && hovered.hole === hole) || (selected?.id === id && selected.hole === hole);
          bit.userData.baseY ??= bit.position.y;
          const k = bit.userData.liftK ?? 0;
          const to = up ? 1 : 0;
          if (k === to) continue;
          const next = stage.reducedMotion ? to : to > k ? Math.min(1, k + dt / SECONDS) : Math.max(0, k - dt / SECONDS);
          bit.userData.liftK = next;
          bit.position.y = bit.userData.baseY + LIFT * (1 - Math.pow(1 - next, 3)); // sai rápido e assenta devagar
        }
      }
    },
    dispose() {
      el?.removeEventListener("pointerleave", leave);
      el?.removeEventListener("pointermove", back);
      hovered = selected = null;
      mark.removeFromParent();
      for (const m of mark.children) (m.geometry.dispose(), m.material.dispose());
    },
  };
}
