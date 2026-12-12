import { HEADS } from "../parts/families/rivets.js";

// Estampos (cabeças) do martelete de rebite, haste padrão .401" (Ø 10,2 mm × 38 mm). Cada um
// encaixa num rebite que o app já desenha (domain/parts/families/rivets.js):
// - universal: a concha tem o diâmetro e a fundura da cabeça do MS20470 do mesmo dash;
// - plano (face de 1"): bate qualquer escareado (MS20426, NAS1097), de qualquer diâmetro.
// O CR3213 (cego) não vai no martelete: é puxado com rebitadeira. Medidas em mm; total = haste +
// corpo (3-1/2" no universal, 2-1/2" no plano, como nos catálogos de estampo .401).
// A caixa (ferramenta "caixa-estampos") guarda em tool.stamps um estampo por posição:
// [{ id: "1".."7", k: chave de RIVET_SETS ou null (posição vazia), s: null | "falta" | "quebrado" }].

export const SET_SHANK = { d: 10.2, l: 38 };
const IN = 25.4;
const FRACTION = { 2: '1/16"', 3: '3/32"', 4: '1/8"', 5: '5/32"', 8: '1/4"' };

const universal = (dash) => {
  const [head, height] = HEADS.MS20470[dash];
  const cup = Math.round(head * IN * 10) / 10;
  return {
    label: "Universal " + FRACTION[dash],
    fits: `MS20470 dash ${dash} (${FRACTION[dash]})`,
    kind: "universal",
    total: 89,
    body: Math.max(12.7, cup + 3), // o corpo envolve a concha
    cup,
    cupDepth: Math.round(height * IN * 10) / 10,
  };
};

export const RIVET_SETS = {
  u2: universal(2),
  u3: universal(3),
  u4: universal(4),
  u5: universal(5),
  u8: universal(8),
  plano: { label: 'Plano 1"', fits: "MS20426 e NAS1097 (escareados)", kind: "plano", total: 64, body: 12.7, face: IN },
};

export const STAMP_STATES = { falta: "Faltando", quebrado: "Quebrado" };
export const CASE_SLOTS = 7;
const DEFAULT = ["u2", "u3", "u4", "u5", "u8", "plano", "plano"];
export const slotIds = () => Array.from({ length: CASE_SLOTS }, (_, i) => String(i + 1));

const keyOf = (k) => (k in RIVET_SETS ? k : null);
const stateOf = (s) => (s in STAMP_STATES ? s : null);

// Estampos da caixa, sempre CASE_SLOTS posições; caixa sem dados (nova) vem com o jogo padrão.
export function stampsOf(tool) {
  const saved = Array.isArray(tool?.stamps) ? tool.stamps : null;
  return slotIds().map((id, i) => {
    if (!saved) return { id, k: DEFAULT[i], s: null };
    const found = saved.find((x) => x?.id === id);
    const k = keyOf(found?.k);
    return { id, k, s: k ? stateOf(found?.s) : null };
  });
}

const withSlot = (tool, id, fn) => stampsOf(tool).map((x) => (x.id === id ? fn(x) : x));
// Devolvem a lista nova de estampos (para tool.stamps).
export const setStamp = (tool, id, k) => withSlot(tool, id, (x) => (keyOf(k) ? { ...x, k, s: x.s } : x));
export const clearStamp = (tool, id) => withSlot(tool, id, (x) => ({ ...x, k: null, s: null }));
export const setStampState = (tool, id, s) => withSlot(tool, id, (x) => (x.k ? { ...x, s: stateOf(s) } : x));

export const stampText = (x) => (x?.k ? RIVET_SETS[x.k].label + " · encaixa " + RIVET_SETS[x.k].fits : "vazio");
// Palavras da busca: "estampo universal 1/8" ms20470 dash 4…" de cada estampo da caixa.
export const stampWords = (tool) =>
  stampsOf(tool)
    .filter((x) => x.k)
    .map((x) => "estampo " + RIVET_SETS[x.k].label + " " + RIVET_SETS[x.k].fits + (x.s ? " " + STAMP_STATES[x.s] : ""))
    .join(" ");
