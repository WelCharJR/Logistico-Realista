import { useCheckouts } from "../../ui/tools/checkoutContext.js";
import { withCheckouts } from "../../domain/tools/checkouts.js";

// Layout que a cena desenha: ferramentas retiradas (nuvem) aparecem como "Falta" na gaveta.
// O layout salvo não muda (a cena só grava a partir do estado do store).
export function useSceneLayout(layout, buildingId) {
  const checkouts = useCheckouts();
  return checkouts ? withCheckouts(layout, buildingId, checkouts.open(buildingId, layout)) : layout;
}
