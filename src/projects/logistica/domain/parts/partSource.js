import { normalizeCode } from "./partCode.js";
import { partSpec } from "./partSpec.js";

// De onde vem a peça que a janela "Conferir peça" mostra, e as regras do cadastro de modelos.
// Ordem: modelo cadastrado > gerado pela norma > sem modelo.

const MB = 1024 * 1024;
export const UPLOAD = { maxBytes: 5 * MB, totalMax: 950 * MB };
const FORMATS = ["glb", "stl"];
const extOf = (name) => String(name).split(".").pop().toLowerCase();

export function validateUpload({ name, size }, totalUsed) {
  if (!FORMATS.includes(extOf(name))) return "format";
  if (!(size > 0)) return "empty";
  if (size > UPLOAD.maxBytes) return "tooBig";
  if (totalUsed + size > UPLOAD.totalMax) return "full";
  return null;
}

export const findEntry = (code, entries) => {
  const n = normalizeCode(code);
  return n ? entries.find((e) => e.code === n) ?? null : null;
};

export function choosePartSource(code, entries) {
  const entry = findEntry(code, entries);
  if (entry) return { source: "upload", entry };
  const spec = partSpec(code);
  if (spec.status === "ok") return { source: "norm", spec };
  if (spec.status === "unknownSize") return { source: "none", reason: "unknownSize", family: spec.family, label: spec.label };
  return { source: "none", reason: "unknown" };
}

// err.network: o download nem chegou à nuvem (sem internet ou rede que diz "online" mas não navega).
export function describeLoadError(err, online) {
  if (err && typeof err.status === "number" && err.status >= 400 && err.status < 500) return "missing";
  if (!online || err?.network) return "offlineNotDownloaded";
  return "broken";
}

// Endereços guardados no aparelho (cache logistico-models) cujo arquivo não está mais na lista.
export const staleModelUrls = (urls, entries) => {
  const keep = new Set(entries.map((e) => e.path));
  return urls.filter((u) => !keep.has(decodeURIComponent(u.split("/part-models/")[1] ?? "")));
};

export function modelSize([x, y, z], unit) {
  const k = unit === "m" ? 1000 : 1;
  const mm = [x * k, y * k, z * k].map((v) => Math.round(v * 1e6) / 1e6);
  const longest = Math.max(...mm);
  return { mm, suspicious: longest < 0.5 || longest > 2000 };
}

// Nome do arquivo no depósito: único por envio (trocar o modelo nunca reaproveita o endereço guardado).
export function modelPath(code, fileName, stamp) {
  const safe = normalizeCode(code).replace(/[^A-Z0-9.-]+/g, "-").replace(/-+/g, "-");
  return `${safe}-${stamp}.${extOf(fileName)}`;
}

// Lista de modelos cadastrados guardada no aparelho: vale na hora, a nuvem atualiza depois.
export const MODELS_KEY = "logistico:part-models";

export function loadCachedModels(storage) {
  try {
    const list = JSON.parse(storage.getItem(MODELS_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((e) => e && typeof e.code === "string" && typeof e.path === "string") : [];
  } catch {
    return [];
  }
}

export function saveCachedModels(storage, entries) {
  try {
    storage.setItem(MODELS_KEY, JSON.stringify(entries));
  } catch {
    /* aparelho sem armazenamento: segue só com a nuvem */
  }
}

const TEXTS = {
  unknown: () => "Não há modelo para este código.",
  unknownSize: ({ label }) => `A família ${label} é conhecida, mas este tamanho não está na tabela.`,
  offlineNotDownloaded: () => "Sem conexão com a nuvem: o modelo cadastrado ainda não foi baixado neste aparelho.",
  missing: () => "O modelo cadastrado não foi encontrado na nuvem.",
  broken: () => "Não foi possível abrir o arquivo do modelo.",
  suspicious: () => "Medidas fora do esperado — confira a unidade (mm ou m).",
};
export const statusText = (status, ctx = {}) => TEXTS[status]?.(ctx) ?? "";

export const UPLOAD_ERRORS = {
  format: "Só arquivos .glb ou .stl. Um STEP pode ser convertido antes (veja o guia).",
  empty: "O arquivo está vazio.",
  tooBig: "O arquivo passa de 5 MB. Exporte uma versão mais leve (malha menos detalhada ou GLB) e tente de novo.",
  full: "O espaço de modelos (950 MB) está cheio. Apague modelos antigos antes.",
};

// Modelo sumiu da nuvem com internet: a lista do aparelho pode estar velha (outro editor trocou o
// arquivo). Atualiza a lista e tenta uma vez de novo.
export const retryAfterLoadError = (status, online, retried) => status === "missing" && online && !retried;
