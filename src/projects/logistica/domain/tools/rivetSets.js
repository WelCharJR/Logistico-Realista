import { HEADS } from "../parts/families/rivets.js";

// Estampos (cabeças) do martelete de rebite, haste padrão .401" (Ø 10,2 mm × 38 mm). Cada um
// encaixa num rebite que o app já desenha (domain/parts/families/rivets.js):
// - universal: a concha tem o diâmetro e a fundura da cabeça do MS20470 do mesmo dash;
// - plano (face de 1"): bate qualquer escareado (MS20426, NAS1097), de qualquer diâmetro.
// O CR3213 (cego) não vai no martelete: é puxado com rebitadeira. Medidas em mm; total = haste +
// corpo (3-1/2" no universal, 2-1/2" no plano, como nos catálogos de estampo .401).
// A caixa (ferramenta "caixa-estampos") guarda em tool.stamps um estampo por posição:
// [{ id: "1".."7", k: chave de RIVET_SETS ou null (posição vazia), s: null | "falta" | "quebrado" }].
// A caixa de sets do squeezer ("caixa-squeezer") é igual, com SQUEEZE_SETS e 8 posições (CASES).

export const SET_SHANK = { d: 10.2, l: 38 };
const IN = 25.4;
const FRACTION = { 2: '1/16"', 3: '3/32"', 4: '1/8"', 5: '5/32"', 8: '1/4"' };
const cupOf = (dash) => {
  const [head, height] = HEADS.MS20470[dash];
  return { cup: Math.round(head * IN * 10) / 10, cupDepth: Math.round(height * IN * 10) / 10 };
};

const universal = (dash) => {
  const { cup, cupDepth } = cupOf(dash);
  return {
    label: "Universal " + FRACTION[dash],
    fits: `MS20470 dash ${dash} (${FRACTION[dash]})`,
    kind: "universal",
    total: 89,
    body: Math.max(12.7, cup + 3), // o corpo envolve a concha
    cup,
    cupDepth,
    shank: SET_SHANK,
  };
};

export const RIVET_SETS = {
  u2: universal(2),
  u3: universal(3),
  u4: universal(4),
  u5: universal(5),
  u8: universal(8),
  plano: { label: 'Plano 1"', fits: "MS20426 e NAS1097 (escareados)", kind: "plano", total: 64, body: 12.7, face: IN, shank: SET_SHANK },
};

// Sets do squeezer (rebitadeira pneumática de compressão, garfo em C): haste de 3/16" (Ø 4,76 mm ×
// 10,7 mm) e corpo curto de 3/8" (9,5 mm), como nos catálogos (Aircraft Spruce, Desoutter/CP).
// Copo: concha da cabeça do MS20470 do mesmo dash; plano: escareados e o lado da cabeça de oficina.
export const SQUEEZE_SHANK = { d: 4.76, l: 10.7 };
const SQUEEZE_TOTAL = 20.2;
const squeezeCup = (dash, body) => ({ label: "Copo " + FRACTION[dash], fits: `MS20470 dash ${dash} (${FRACTION[dash]})`, kind: "universal", total: SQUEEZE_TOTAL, body, ...cupOf(dash), shank: SQUEEZE_SHANK });
const squeezeFlat = (label, face) => ({ label: "Plano " + label, fits: "MS20426 e NAS1097 (escareados) e a cabeça de oficina", kind: "plano", total: SQUEEZE_TOTAL, body: face, face, shank: SQUEEZE_SHANK });
export const SQUEEZE_SETS = {
  sq2: squeezeCup(2, 9.5),
  sq3: squeezeCup(3, 9.5),
  sq4: squeezeCup(4, 9.5),
  sq5: squeezeCup(5, 12.7),
  plano38: squeezeFlat('3/8"', 9.5),
  plano12: squeezeFlat('1/2"', 12.7),
};
// todas as chaves são diferentes entre os dois jogos: o 3D acha o set só pela chave
export const ALL_SETS = { ...RIVET_SETS, ...SQUEEZE_SETS };

// Caixas de estampos: o jogo de cada uma, as posições e o jogo de uma caixa nova.
export const CASES = {
  "caixa-estampos": { sets: RIVET_SETS, slots: 7, defaults: ["u2", "u3", "u4", "u5", "u8", "plano", "plano"], title: "Estampos" },
  "caixa-squeezer": { sets: SQUEEZE_SETS, slots: 8, defaults: ["sq2", "sq3", "sq4", "sq5", "plano38", "plano38", "plano12", "plano12"], title: "Sets do squeezer" },
};
export const isSetCase = (type) => Object.prototype.hasOwnProperty.call(CASES, type);
export const caseOf = (tool) => CASES[tool?.type] || CASES["caixa-estampos"];

export const STAMP_STATES = { falta: "Faltando", quebrado: "Quebrado" };
export const CASE_SLOTS = CASES["caixa-estampos"].slots;
export const slotIds = (n = CASE_SLOTS) => Array.from({ length: n }, (_, i) => String(i + 1));

const keyOf = (tool, k) => (Object.prototype.hasOwnProperty.call(caseOf(tool).sets, k) ? k : null);
const stateOf = (s) => (s in STAMP_STATES ? s : null);

// Estampos da caixa, sempre as posições dela; caixa sem dados (nova) vem com o jogo padrão.
export function stampsOf(tool) {
  const saved = Array.isArray(tool?.stamps) ? tool.stamps : null;
  const c = caseOf(tool);
  return slotIds(c.slots).map((id, i) => {
    if (!saved) return { id, k: c.defaults[i], s: null };
    const found = saved.find((x) => x?.id === id);
    const k = keyOf(tool, found?.k);
    return { id, k, s: k ? stateOf(found?.s) : null };
  });
}

const withSlot = (tool, id, fn) => stampsOf(tool).map((x) => (x.id === id ? fn(x) : x));
// Devolvem a lista nova de estampos (para tool.stamps).
export const setStamp = (tool, id, k) => withSlot(tool, id, (x) => (keyOf(tool, k) ? { ...x, k, s: x.s } : x));
export const clearStamp = (tool, id) => withSlot(tool, id, (x) => ({ ...x, k: null, s: null }));
export const setStampState = (tool, id, s) => withSlot(tool, id, (x) => (x.k ? { ...x, s: stateOf(s) } : x));

export const stampText = (x) => (x?.k && ALL_SETS[x.k] ? ALL_SETS[x.k].label + " · encaixa " + ALL_SETS[x.k].fits : "vazio");
// Palavras da busca: "estampo universal 1/8" ms20470 dash 4…" de cada estampo da caixa.
export const stampWords = (tool) =>
  stampsOf(tool)
    .filter((x) => x.k)
    .map((x) => (tool?.type === "caixa-squeezer" ? "set squeezer " : "estampo ") + ALL_SETS[x.k].label + " " + ALL_SETS[x.k].fits + (x.s ? " " + STAMP_STATES[x.s] : ""))
    .join(" ");
