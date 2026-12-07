import { SHORT_DASH, THREADS, finish, inch, okSpec, unknownFinish, unknownSize } from "../partCode.js";

// Porcas e colar Hi-Lok. Medidas em polegadas.
// Fonte principal: tabelas de porcas do manual da Spa (https://flywithspa.com/docs/pbm/toc453317740.html,
// consultada em 2026-12-07) — altura e chave (entre faces).
// MS21042-04 e HL70: fichas da Military-Fasteners (catalog/pdf/MS21042-04, HL70-6, HL70-8), que dão
// mínimo e máximo; usamos o meio da faixa.

const CAD = finish("Aço cadmiado", "#c8b98a");
const INOX = finish("Aço inox", "#c4c8cc");
const LABELS = { thread: "Diâmetro da rosca", across: "Entre faces (chave)", height: "Altura" };

const nutSpec = (family, code, [across, height], fin, name) => {
  const [thread, dia] = THREADS[code];
  return okSpec(family, {
    kind: "nut",
    name,
    dims: { thread: inch(dia), across: inch(across), height: inch(height) },
    dimLabels: LABELS,
    finish: fin,
    thread,
  });
};

// MS21042: porca autotravante de perfil baixo, toda metálica. [entre faces, altura]
const MS21042 = { 440: [0.154, 0.114], 632: [0.1875, 0.141], 832: [0.21875, 0.188], 1032: [0.25, 0.188], 428: [0.3125, 0.219], 524: [0.375, 0.266], 624: [0.4375, 0.282] };

export const ms21042 = {
  id: "MS21042",
  label: "Porca autotravante MS21042",
  match: (code) => {
    const m = /^MS21042-?([A-Z]?)-?(\d+)$/.exec(code);
    return m && { letter: m[1], dash: m[2] };
  },
  spec({ letter, dash }) {
    const code = SHORT_DASH[dash];
    if (!MS21042[code]) return unknownSize(this);
    const fin = letter === "" || letter === "L" ? CAD : unknownFinish();
    return nutSpec(this, code, MS21042[code], fin);
  },
};

// AN365 (= MS21044): porca autotravante com anel de nylon. [entre faces, altura]
const AN365 = { 440: [0.25, 0.157], 632: [0.3125, 0.188], 832: [0.34375, 0.25], 1032: [0.375, 0.25], 428: [0.4375, 0.328], 524: [0.5, 0.36], 624: [0.5625, 0.469] };
const AN365_FINISH = { "": CAD, C: INOX, D: finish("Alumínio", "#d3d6da") };

export const an365 = {
  id: "AN365",
  label: "Porca com anel de nylon AN365",
  match: (code) => {
    const m = /^AN365-?([A-Z]?)-?(\d+)A?$/.exec(code);
    return m && { letter: m[1], code: m[2] };
  },
  spec({ letter, code }) {
    if (!AN365[code]) return unknownSize(this);
    return nutSpec(this, code, AN365[code], AN365_FINISH[letter] ?? unknownFinish());
  },
};

// AN310: porca castelo. [entre faces, altura]
const AN310 = { 1032: [0.375, 0.25], 428: [0.4375, 0.281], 524: [0.5, 0.328], 624: [0.5625, 0.406], 820: [0.75, 0.563], 1216: [1.125, 0.813] };

export const an310 = {
  id: "AN310",
  label: "Porca castelo AN310",
  match: (code) => {
    const m = /^AN310-?([A-Z]?)-?(\d+)$/.exec(code);
    return m && { letter: m[1], dash: m[2] };
  },
  spec({ letter, dash }) {
    const code = SHORT_DASH[dash];
    if (!AN310[code]) return unknownSize(this);
    return nutSpec(this, code, AN310[code], { "": CAD, C: INOX }[letter] ?? unknownFinish());
  },
};

// HL70: colar Hi-Lok de alumínio 2024 anodizado vermelho. [diâmetro externo, altura, diâmetro interno]
const HL70 = { 6: [0.305, 0.447, 0.188, 1032], 8: [0.41, 0.542, 0.2565, 428] };

export const hl70 = {
  id: "HL70",
  label: "Colar Hi-Lok HL70",
  match: (code) => {
    const m = /^HL70-?(\d+)$/.exec(code);
    return m && { dash: m[1] };
  },
  spec({ dash }) {
    const row = HL70[dash];
    if (!row) return unknownSize(this);
    const [od, height, id, code] = row;
    return okSpec(this, {
      kind: "collar",
      dims: { od: inch(od), height: inch(height), id: inch(id) },
      dimLabels: { od: "Diâmetro externo", height: "Altura (antes de quebrar)", id: "Diâmetro interno" },
      finish: finish("Alumínio anodizado vermelho", "#b8383b"),
      thread: THREADS[code][0],
    });
  },
};
