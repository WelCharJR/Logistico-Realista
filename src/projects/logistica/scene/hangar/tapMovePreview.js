import * as THREE from "three";
import { halfOf } from "../../domain/hangar/placement.js";
import { sizeOf } from "../../domain/tools/brocario.js";

// Prévia do "mover por toque" (celular): o móvel vai para a pose escolhida com a pegada verde ou
// vermelha do arrasto. Nada é gravado aqui; o layout só muda no "Pronto" (app/useTapMove).
// Enquanto dura, stage.state.tapMoving guarda o id para as sincronizações não puxarem o móvel de volta.
const LIFT = 0.15; // m

// Estação: o grupo foi montado nas coordenadas do hangar; para girar em volta do centro dela (c)
// e andar (d), gira o grupo e corrige a posição: p' = R·(p - c) + c + d.
function poseStationRoot(root, origin, pose) {
  const a = (((pose.rotation || 0) - (origin.rotation || 0)) * Math.PI) / 180;
  const c = Math.cos(a),
    s = Math.sin(a);
  root.rotation.y = a;
  root.position.set(pose.x - (origin.x * c + origin.z * s), 0, pose.z - (-origin.x * s + origin.z * c));
}

export function createTapMovePreview(stage) {
  const { kanbanMeshes, cabinetMeshes, pescadorMeshes, dragFx } = stage;
  const meshOf = (kind, id) => ({ cabinet: cabinetMeshes, brocario: stage.brocarioMeshes, pescador: pescadorMeshes, room: stage.roomMeshes }[kind] || kanbanMeshes).get(id);
  const place = (mesh, { x, z, rotation, wall }) => {
    if (wall) {
      // sala: o grupo fica na parede (fundo ou frente, girado), não no centro
      mesh.position.x = x;
      mesh.position.z = wall === "back" ? stage.bounds.minZ : stage.bounds.maxZ;
      mesh.rotation.y = wall === "back" ? 0 : Math.PI;
      return;
    }
    mesh.position.x = x;
    mesh.position.z = z;
    mesh.rotation.y = THREE.MathUtils.degToRad(rotation || 0);
  };
  let last = null; // último estado mostrado (a área se move por deslocamento a partir da origem)
  // a área e as estações dela (andam juntas)
  const areaRoots = (id) => [stage.drawnById?.get("area:" + id)?.root, ...(stage.drawnMeshes || []).filter((m) => m.userData.kind === "station" && m.userData.areaId === id)].filter(Boolean);
  return {
    show(state) {
      if (!state?.pose) return;
      last = state;
      if (state.kind === "station") {
        const root = stage.drawnById?.get("station:" + state.id)?.root;
        if (root) poseStationRoot(root, state.origin, state.pose);
        const fp = state.footprint; // pegada da estação (o giro dela pode diferir 90° do da peça)
        dragFx.show(state.pose, state.pose.rotation + (fp?.turn || 0), state.problem, [], fp ? { halfX: fp.halfX, halfZ: fp.halfZ } : null);
        return;
      }
      if (state.kind === "area") {
        // a área inteira desliza (como o arrasto do PC); a cena a refaz nos pontos novos ao gravar
        for (const root of areaRoots(state.id)) root.position.set(state.pose.x - state.origin.x, 0, state.pose.z - state.origin.z);
        return;
      }
      stage.state.tapMoving = state.id;
      const mesh = meshOf(state.kind, state.id);
      if (mesh) {
        place(mesh, state.pose);
        // o móvel sobe um pouco enquanto está sendo movido (como no Sims)
        if (mesh.userData.moveBaseY === undefined) mesh.userData.moveBaseY = state.kind === "brocario" ? 0 : mesh.position.y; // o brocário movido vai para o chão
        mesh.position.y = mesh.userData.moveBaseY + LIFT;
      }
      const size = state.kind === "kanban" ? null : state.kind === "room" ? (mesh ? { halfX: mesh.userData.halfX, halfZ: mesh.userData.halfZ } : null) : state.kind === "brocario" && mesh ? sizeOf(mesh.userData) : halfOf(state.kind, mesh?.userData);
      dragFx.show(state.pose, state.pose.rotation, state.problem, [], size);
    },
    // restore: { id, kind, x, z, rotation } (cancelMove ou a pose gravada)
    clear(restore) {
      if (last?.kind === "station") {
        // cancelou: volta; gravou: a cena troca pela estação refeita
        const root = stage.drawnById?.get("station:" + last.id)?.root;
        if (root) restore ? poseStationRoot(root, last.origin, restore) : (root.position.set(0, 0, 0), (root.rotation.y = 0));
        last = null;
        dragFx.hide();
        return;
      }
      if (last?.kind === "area") {
        // cancelou: volta; gravou: fica deslocada até a cena trocar pela área refeita
        for (const root of areaRoots(last.id)) root.position.set(restore ? restore.x - last.origin.x : 0, 0, restore ? restore.z - last.origin.z : 0);
        last = null;
        return;
      }
      last = null;
      stage.state.tapMoving = null;
      dragFx.hide();
      for (const m of [...kanbanMeshes.values(), ...cabinetMeshes.values(), ...(stage.brocarioMeshes?.values() || []), ...(pescadorMeshes?.values() || []), ...(stage.roomMeshes?.values() || [])]) {
        if (m.userData.moveBaseY === undefined) continue;
        m.position.y = m.userData.moveBaseY;
        delete m.userData.moveBaseY;
      }
      const mesh = restore && meshOf(restore.kind, restore.id);
      if (mesh) place(mesh, restore);
    },
  };
}
