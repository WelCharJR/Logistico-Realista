import { finish, inch, okSpec, unknownFinish, unknownSize } from "../partCode.js";

// Rebites. Diâmetro = 1º dash em 1/32", comprimento = 2º dash em 1/16" (aceita meio, ex. 4.5).
// MS20470 conta o comprimento só da haste; MS20426 e NAS1097 (escareados) incluem a cabeça.
// Fontes (consultadas em 2026-12-07):
// - MS20470/MS20426: tabelas de rebites mil. spec. da McMaster-Carr (mcmaster.com/ms-20470-rivets, ms-20426-rivets).
// - NAS1097: fichas da Military-Fasteners (catalog/pdf/NAS1097AD4-4.5, NAS1097AD5-5D) — meio da faixa.
// - CR3213: fichas da Military-Fasteners (rivets/blind rivets/CR3213-4-03, CR3213-5-04, CR3213-6-04) — meio da faixa.
// Material pela letra (marca na cabeça): A 1100, AD 2117-T4, D 2017-T4, DD 2024-T4, B 5056, E 7050.

const MATERIAL = {
  A: finish("Alumínio 1100 (cabeça lisa)", "#d3d6da"),
  AD: finish("Alumínio 2117-T4, cromatizado dourado (covinha na cabeça)", "#d4b46a"),
  D: finish("Alumínio 2017-T4 (ponto em relevo na cabeça)", "#cfd2d6"),
  DD: finish("Alumínio 2024-T4 (duas barras na cabeça)", "#cfd2d6"),
  B: finish("Alumínio 5056 (cruz na cabeça)", "#cfd2d6"),
  E: finish("Alumínio 7050 (anel na cabeça)", "#cfd2d6"),
};

const LABELS = { diameter: "Diâmetro", length: "Comprimento", head: "Diâmetro da cabeça", headHeight: "Altura da cabeça" };

// [diâmetro da cabeça, altura da cabeça] por dash de diâmetro.
export const HEADS = {
  MS20470: { 2: [0.131, 0.037], 3: [0.196, 0.05], 4: [0.262, 0.064], 5: [0.328, 0.077], 8: [0.525, 0.117] },
  MS20426: { 2: [0.118, 0.022], 3: [0.183, 0.036], 4: [0.229, 0.042], 5: [0.29, 0.055], 6: [0.357, 0.07], 8: [0.48, 0.095] },
  NAS1097: { 4: [0.192, 0.033], 5: [0.24325, 0.0372] },
};

const solid = (id, label, head, includesHead) => ({
  id,
  label,
  match: (code) => {
    const m = new RegExp(`^${id}([A-Z]+)-?(\\d+)-(\\d+(?:\\.5)?)$`).exec(code);
    return m && { letter: m[1], dia: Number(m[2]), len: Number(m[3]) };
  },
  spec({ letter, dia, len }) {
    const row = HEADS[id][dia];
    if (!row) return unknownSize(this);
    const spec = okSpec(this, {
      kind: "rivet",
      dims: { diameter: inch(dia / 32), length: inch(len / 16), head: inch(row[0]), headHeight: inch(row[1]) },
      dimLabels: includesHead ? { ...LABELS, length: "Comprimento total (com a cabeça)" } : LABELS,
      finish: MATERIAL[letter] ?? unknownFinish(),
    });
    return { ...spec, head, lengthIncludesHead: includesHead };
  },
});

export const ms20470 = solid("MS20470", "Rebite cabeça universal MS20470", "universal", false);
export const ms20426 = solid("MS20426", "Rebite escareado 100° MS20426", "countersunk", true);
export const nas1097 = solid("NAS1097", "Rebite escareado reduzido NAS1097", "countersunk", true);

// CR3213-<diâmetro 1/32>-<pega máxima 1/16>. [diâmetro da cabeça, altura]
const CR3213 = { 4: [0.25, 0.059], 5: [0.312, 0.072], 6: [0.375, 0.085] };

export const cr3213 = {
  id: "CR3213",
  label: "Rebite cego CherryMAX CR3213",
  match: (code) => {
    const m = /^CR3213-?(\d)-(\d+)$/.exec(code);
    return m && { dia: Number(m[1]), grip: Number(m[2]) };
  },
  spec({ dia, grip }) {
    const row = CR3213[dia];
    if (!row) return unknownSize(this);
    const gripIn = grip / 16;
    const spec = okSpec(this, {
      kind: "blindRivet",
      dims: { diameter: inch(dia / 32), grip: inch(gripIn), length: inch(gripIn + 0.1), head: inch(row[0]), headHeight: inch(row[1]) },
      dimLabels: { ...LABELS, grip: "Pega máxima", length: "Comprimento da luva" },
      finish: finish("Luva de alumínio 5056 cromatizada, haste de aço", "#cfc39a"),
      approx: ["length"],
    });
    return { ...spec, head: "universal" };
  },
};

// Sólidos de cabeça universal em aço (MS20613) e monel (MS20615): MS2061x-<diâmetro 1/32><letra>
// <comprimento 1/16 da haste>. A cabeça é a mesma do MS20470 (ficha MS20615-4M6 da Military-Fasteners
// e tabela de cabeças do guia Hanson, consultadas em 2026-12-17); 3/16" (dash 6): diâmetro do guia
// Hanson, altura não encontrada (aproximada). Letras: MS20615 M = monel (níquel 400, confirmado);
// MS20613 C = aço carbono e P = inox passivado (como nos catálogos; confira na norma NASM20613).
const STEEL_HEADS = { ...HEADS.MS20470, 6: [0.394, 0.09] };
const STEEL_MATERIAL = {
  MS20613: { C: finish("Aço carbono cadmiado", "#c9cbbf"), P: finish("Aço inox passivado", "#c2c6cb") },
  MS20615: { M: finish("Monel (liga de níquel 400)", "#b9b4a6") },
};
const steelSolid = (id, label) => ({
  id,
  label,
  match: (code) => {
    const m = new RegExp(`^${id}-?(\\d)([A-Z]+)(\\d+(?:\\.5)?)$`).exec(code);
    return m && { dia: Number(m[1]), letter: m[2], len: Number(m[3]) };
  },
  spec({ dia, letter, len }) {
    const row = STEEL_HEADS[dia];
    if (!row) return unknownSize(this);
    const spec = okSpec(this, {
      kind: "rivet",
      dims: { diameter: inch(dia / 32), length: inch(len / 16), head: inch(row[0]), headHeight: inch(row[1]) },
      dimLabels: LABELS,
      finish: STEEL_MATERIAL[id][letter] ?? unknownFinish(),
      approx: dia === 6 ? ["headHeight"] : [],
    });
    return { ...spec, head: "universal", lengthIncludesHead: false };
  },
});
export const ms20613 = steelSolid("MS20613", "Rebite cabeça universal de aço MS20613");
export const ms20615 = steelSolid("MS20615", "Rebite cabeça universal de monel MS20615");

// Cegos Cherry autotravantes (puxar): MS20600 cabeça protuberante, MS20601 escareada 100°.
// MS2060x<material da luva><diâmetro 1/32><haste: W serrilhada, K de botão><pega máxima 1/16>.
// Material: AD alumínio, B alumínio 5056, M monel. As medidas de cabeça e de luva não foram achadas
// nas normas (consulta de 2026-12-17): cabeça como a do MS20470/MS20426 e luva = pega + 0,1",
// tudo marcado como aproximado.
const BLIND_HEADS = { universal: { 4: [0.262, 0.064], 5: [0.328, 0.077], 6: [0.394, 0.09] }, countersunk: { 4: HEADS.MS20426[4], 5: HEADS.MS20426[5], 6: HEADS.MS20426[6] } };
const SLEEVE = {
  AD: finish("Luva de alumínio (AD), haste de aço", "#d4b46a"),
  B: finish("Luva de alumínio 5056, haste de aço", "#cfd2d6"),
  M: finish("Luva de monel, haste de aço", "#b9b4a6"),
};
const STEM = { W: "haste serrilhada", K: "haste de botão" };
const cherry = (id, label, head) => ({
  id,
  label,
  match: (code) => {
    const m = new RegExp(`^${id}([A-Z]+?)(\\d)([WK])(\\d+)$`).exec(code);
    return m && { letter: m[1], dia: Number(m[2]), stem: m[3], grip: Number(m[4]) };
  },
  spec({ letter, dia, stem, grip }) {
    const row = BLIND_HEADS[head][dia];
    if (!row) return unknownSize(this);
    const gripIn = grip / 16;
    const spec = okSpec(this, {
      kind: "blindRivet",
      name: `${label}, ${STEM[stem]}`,
      dims: { diameter: inch(dia / 32), grip: inch(gripIn), length: inch(gripIn + 0.1), head: inch(row[0]), headHeight: inch(row[1]) },
      dimLabels: { ...LABELS, grip: "Pega máxima", length: "Comprimento da luva" },
      finish: SLEEVE[letter] ?? unknownFinish(),
      approx: ["length", "head", "headHeight"],
    });
    return { ...spec, head, lengthIncludesHead: false };
  },
});
export const ms20600 = cherry("MS20600", "Rebite cego Cherry MS20600 (cabeça universal)", "universal");
export const ms20601 = cherry("MS20601", "Rebite cego Cherry MS20601 (escareado 100°)", "countersunk");
