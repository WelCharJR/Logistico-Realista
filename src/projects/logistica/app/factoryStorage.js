import lz from "lz-string";
import { KEY, FACTORY_KEY } from "../domain/constants.js";
import { gaviaoPeixotoFactory } from "../domain/demo/gaviaoPeixoto.js";
import { migrateV1, sanitizeFactory } from "../domain/factory/factory.js";

export const STORAGE_WARN_CHARS = 4_000_000;
// Perto do limite (~5 M por site) a fábrica é guardada comprimida (lz-string, ~15x menor). Abaixo
// fica em JSON: comprimir é síncrono e custa ~0,4 s por milhão de caracteres a cada salvamento, só
// vale quando a outra opção é não caber. O aviso de "quase cheio" mede o que foi guardado.
export const COMPRESS_FROM_CHARS = 3_000_000;
const LZ = "lz:";

const readJson = (storage, key) => {
  try {
    const raw = storage.getItem(key);
    return JSON.parse(raw?.startsWith(LZ) ? lz.decompressFromUTF16(raw.slice(LZ.length)) : raw);
  } catch {
    return null;
  }
};

// Sem nada salvo (ou com dado inválido): a planta de Gavião Peixoto. Fábrica salva nunca é trocada.
export function loadFactory(storage) {
  if (!storage) return { factory: gaviaoPeixotoFactory(), source: "new", dropped: 0 };
  try {
    const v2 = sanitizeFactory(readJson(storage, FACTORY_KEY));
    if (v2) return { factory: v2.factory, source: "v2", dropped: v2.dropped };
  } catch {
    /* v2 inválido: tenta o v1 */
  }
  const old = readJson(storage, KEY);
  if (old && typeof old === "object") {
    try {
      return { factory: migrateV1(old), source: "v1", dropped: 0 };
    } catch {
      /* v1 inválido: cai para a planta */
    }
  }
  return { factory: gaviaoPeixotoFactory(), source: "new", dropped: 0 };
}

const isQuota = (e) =>
  e?.name === "QuotaExceededError" || e?.name === "NS_ERROR_DOM_QUOTA_REACHED" || e?.code === 22 || e?.code === 1014;

export function saveFactory(factory, storage) {
  if (!storage) return { ok: false, error: "unknown" };
  try {
    const json = JSON.stringify(factory);
    const value = json.length >= COMPRESS_FROM_CHARS ? LZ + lz.compressToUTF16(json) : json;
    storage.setItem(FACTORY_KEY, value);
    return { ok: true, chars: value.length };
  } catch (e) {
    return { ok: false, error: isQuota(e) ? "quota" : "unknown" };
  }
}
