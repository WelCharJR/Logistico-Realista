import { THREADS, finish, inch, okSpec, unknownFinish, unknownSize } from "../partCode.js";

// Parafusos. Medidas em polegadas.
// Fontes (consultadas em 2026-12-07):
// - AN: regra do dash (polegadas + oitavos) da TM 1-1500-204-23-6, tabela 2-5; chave, altura da cabeça,
//   comprimento real e pega da McMaster-Carr (mcmaster.com/army-navy-hex-bolts); AN3 da ficha
//   Military-Fasteners AN3-5A (meio da faixa).
// - MS24693: fichas da Boeing Distribution / Military-Fasteners (MS24693C4, C274) e McMaster (C3, C4).
//   A altura da cabeça do #10 sai da geometria do cone de 100° (marcada como aproximada).

const CAD = finish("Aço cadmiado", "#c8b98a");
const INOX = finish("Aço inox", "#c4c8cc");
const LABELS = { diameter: "Diâmetro", length: "Comprimento (sob a cabeça)", grip: "Pega (parte lisa)", head: "Cabeça entre faces", headHeight: "Altura da cabeça" };

// AN<n>: [rosca, entre faces, altura da cabeça, acréscimo ao comprimento nominal, comprimento da rosca]
const AN = {
  3: [1032, 0.371, 0.125, 1 / 32, 13 / 32],
  4: [428, 0.4375, 11 / 64, 1 / 32, 15 / 32],
  5: [524, 0.5, 13 / 64, 3 / 32, 17 / 32],
  6: [624, 0.5625, 15 / 64, 5 / 64, 41 / 64],
  8: [820, 0.75, 19 / 64, 3 / 32, 25 / 32],
};
const AN_FINISH = { "": CAD, C: INOX, DD: finish("Alumínio 2024 anodizado", "#9fb3cc") };

// Dash: dezenas = polegadas, unidade = oitavos (0 a 7).
const nominalLength = (dash) => (dash % 10 > 7 || dash < 3 ? null : Math.floor(dash / 10) + (dash % 10) / 8);

export const anBolt = {
  id: "AN3-AN8",
  label: "Parafuso AN",
  match: (code) => {
    const m = /^AN([3-8])(C|DD)?(H)?-?(\d{1,3})(A?)$/.exec(code);
    return m && { size: Number(m[1]), letter: m[2] ?? "", dash: Number(m[4]), undrilled: m[5] === "A" };
  },
  spec({ size, letter, dash, undrilled }) {
    const row = AN[size];
    const nominal = nominalLength(dash);
    if (!row || nominal === null) return unknownSize(this);
    const [code, across, headHeight, extra, threadLen] = row;
    const length = nominal + extra;
    const spec = okSpec(this, {
      kind: "bolt",
      name: `Parafuso AN${size}`,
      dims: { diameter: inch(size / 16), length: inch(length), grip: inch(Math.max(0, length - threadLen)), head: inch(across), headHeight: inch(headHeight) },
      dimLabels: LABELS,
      finish: AN_FINISH[letter] ?? unknownFinish(),
      thread: THREADS[code][0],
    });
    return { ...spec, drilled: !undrilled };
  },
};

// MS24693: dash = combinação tabelada de rosca e comprimento. [rosca, comprimento, cabeça, altura, altura aproximada?]
const MS24693 = {
  3: [440, 5 / 16, 0.225, 0.049, false],
  4: [440, 3 / 8, 0.225, 0.049, false],
  272: [1032, 1 / 2, 0.385, 0.0818, true],
  273: [1032, 5 / 8, 0.385, 0.0818, true],
  274: [1032, 3 / 4, 0.385, 0.0818, true],
};
const MS24693_FINISH = { C: finish("Aço inox passivado", "#c4c8cc"), S: CAD, A: finish("Alumínio anodizado", "#9fb3cc") };

export const ms24693 = {
  id: "MS24693",
  label: "Parafuso escareado 100° MS24693",
  match: (code) => {
    const m = /^MS24693-?([A-Z]{1,2})(\d+)$/.exec(code);
    return m && { letter: m[1], dash: m[2] };
  },
  spec({ letter, dash }) {
    const row = MS24693[dash];
    if (!row) return unknownSize(this);
    const [code, length, head, headHeight, approx] = row;
    return okSpec(this, {
      kind: "screw",
      dims: { diameter: inch(THREADS[code][1]), length: inch(length), head: inch(head), headHeight: inch(headHeight) },
      dimLabels: { diameter: "Diâmetro", length: "Comprimento total (com a cabeça)", head: "Diâmetro da cabeça", headHeight: "Altura da cabeça" },
      finish: MS24693_FINISH[letter] ?? unknownFinish(),
      thread: THREADS[code][0],
      approx: approx ? ["headHeight"] : [],
    });
  },
};

// Famílias reconhecidas cujas tabelas o Wel ainda vai passar: nenhuma medida é inventada.
const pending = (id, label, re) => ({ id, label, match: (code) => re.test(code) && {}, spec() { return unknownSize(this); } });
export const nas620x = pending("NAS6203-NAS6208", "Parafuso NAS6200", /^NAS620[3-8]/);
export const ms27039 = pending("MS27039", "Parafuso cabeça panela MS27039", /^MS27039/);
export const hl10 = pending("HL10", "Pino Hi-Lok HL10", /^HL10(?!\d)/);
