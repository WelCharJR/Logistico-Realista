import { normalizeCode } from "./partCode.js";
import { an960, nas1149 } from "./families/washers.js";
import { nas1611 } from "./families/orings.js";
import { an310, an365, hl70, ms21042 } from "./families/nuts.js";
import { cr3213, ms20426, ms20470, ms20600, ms20601, ms20613, ms20615, ms20604, nas1097, popIfi } from "./families/rivets.js";
import { anBolt, hl10, ms24693, ms27039, nas620x } from "./families/bolts.js";
import { drill } from "./families/drills.js";

export { NEUTRAL } from "./partCode.js";

// Famílias de peças padrão reconhecidas, na ordem em que o código é testado.
export const FAMILIES = [an960, nas1149, nas1611, ms21042, an365, an310, hl70, ms20470, ms20426, nas1097, cr3213, ms20613, ms20615, ms20600, ms20601, ms20604, popIfi, anBolt, ms24693, nas620x, ms27039, hl10, drill];

// Especificação de uma unidade a partir do código de rastreio (medidas em mm).
export function partSpec(code) {
  const n = normalizeCode(code);
  if (!n) return { status: "unknown" };
  for (const family of FAMILIES) {
    const parsed = family.match(n);
    if (parsed) return family.spec(parsed);
  }
  return { status: "unknown" };
}
