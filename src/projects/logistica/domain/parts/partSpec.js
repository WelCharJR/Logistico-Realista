import { normalizeCode } from "./partCode.js";
import { an960, nas1149 } from "./families/washers.js";
import { nas1611 } from "./families/orings.js";
import { an310, an365, hl70, ms21042 } from "./families/nuts.js";

export { NEUTRAL } from "./partCode.js";

// Famílias de peças padrão reconhecidas, na ordem em que o código é testado.
export const FAMILIES = [an960, nas1149, nas1611, ms21042, an365, an310, hl70];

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
