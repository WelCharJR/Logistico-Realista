import * as THREE from "three";
import { CABINET } from "../../domain/tools/cabinet.js";

// Prévia do "mover por toque" (celular): o móvel vai para a pose escolhida com a pegada verde ou
// vermelha do arrasto. Nada é gravado aqui; o layout só muda no "Pronto" (app/useTapMove).
// Enquanto dura, stage.state.tapMoving guarda o id para as sincronizações não puxarem o móvel de volta.
export function createTapMovePreview(stage) {
  const { kanbanMeshes, cabinetMeshes, dragFx } = stage;
  const meshOf = (kind, id) => (kind === "cabinet" ? cabinetMeshes : kanbanMeshes).get(id);
  const place = (mesh, { x, z, rotation }) => {
    mesh.position.x = x;
    mesh.position.z = z;
    mesh.rotation.y = THREE.MathUtils.degToRad(rotation || 0);
  };
  return {
    show(state) {
      if (!state?.pose) return;
      stage.state.tapMoving = state.id;
      const mesh = meshOf(state.kind, state.id);
      if (mesh) place(mesh, state.pose);
      const size = state.kind === "cabinet" ? { halfX: CABINET.w / 2, halfZ: CABINET.d / 2 } : null;
      dragFx.show(state.pose, state.pose.rotation, state.problem, [], size);
    },
    // restore: { id, kind, x, z, rotation } (cancelMove ou a pose gravada)
    clear(restore) {
      stage.state.tapMoving = null;
      dragFx.hide();
      const mesh = restore && meshOf(restore.kind, restore.id);
      if (mesh) place(mesh, restore);
    },
  };
}
