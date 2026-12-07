import { finish, inch, okSpec, unknownFinish, unknownSize } from "../partCode.js";

// Arruelas planas AN960 e NAS1149 (a NAS1149 substitui a AN960 com as mesmas medidas).
// Fonte: tabela de referência AN960 ↔ NAS1149 da Aircraft Spruce
// (https://aircraftspruce.com/catalog/hapages/flatwashers.php, consultada em 2026-12-07).
// Colunas: [diâmetro externo, diâmetro interno, espessura normal, espessura leve "L"] em polegadas.
const AN960 = {
  3: [0.25, 0.105, 0.032, 0.016],
  4: [0.312, 0.125, 0.032, 0.016],
  5: [0.438, 0.14, 0.042, null],
  6: [0.375, 0.149, 0.032, 0.016],
  8: [0.375, 0.174, 0.032, 0.016],
  10: [0.438, 0.203, 0.063, 0.032],
  416: [0.5, 0.265, 0.063, 0.032],
  516: [0.562, 0.328, 0.063, 0.032],
  616: [0.625, 0.39, 0.063, 0.032],
  716: [0.75, 0.453, 0.063, 0.032],
  816: [0.875, 0.515, 0.063, 0.032],
  916: [1.062, 0.578, 0.063, 0.032],
  1016: [1.188, 0.64, 0.063, 0.032],
  1216: [1.312, 0.765, 0.09, 0.032],
};

const LABELS = { od: "Diâmetro externo", id: "Diâmetro interno", thickness: "Espessura" };
const CAD = "#c8b98a";
const ANOD = "#9fb3cc";

const AN960_FINISH = {
  "": finish("Aço carbono cadmiado", CAD),
  C: finish("Aço inox", "#c4c8cc"),
  D: finish("Alumínio 2024", "#d3d6da"),
  PD: finish("Alumínio anodizado", ANOD),
};

const washer = (family, size, thickness, fin) => {
  const [od, id] = AN960[size];
  return okSpec(family, {
    kind: "washer",
    dims: { od: inch(od), id: inch(id), thickness: inch(thickness) },
    dimLabels: LABELS,
    finish: fin,
  });
};

export const an960 = {
  id: "AN960",
  label: "Arruela plana AN960",
  kind: "washer",
  match: (code) => {
    const m = /^AN960([A-Z]*)-?(\d+)(L?)$/.exec(code);
    return m && { prefix: m[1], size: m[2], light: m[3] === "L" };
  },
  spec({ prefix, size, light }) {
    const row = AN960[size];
    const thickness = row && (light ? row[3] : row[2]);
    if (!thickness) return unknownSize(this);
    return washer(this, size, thickness, AN960_FINISH[prefix] ?? unknownFinish());
  },
};

// NAS1149 <material><tamanho><espessura em milésimos><acabamento>, ex. NAS1149F0363P.
const NAS_SIZE = { N3: 3, N4: 4, N5: 5, N6: 6, N8: 8, "03": 10, "04": 416, "05": 516, "06": 616, "07": 716, "08": 816, "09": 916, 10: 1016, 12: 1216 };
const NAS_MATERIAL = { C: "Aço inox", F: "Aço carbono", D: "Alumínio 2024" };
const NAS_FINISH = { P: ["cadmiado", CAD], R: ["passivado", null], K: ["anodizado", ANOD], H: ["com tratamento químico", "#cfb56a"] };
const BARE = { C: "#c4c8cc", F: "#8f9296", D: "#d3d6da" };

export const nas1149 = {
  id: "NAS1149",
  label: "Arruela plana NAS1149",
  kind: "washer",
  match: (code) => {
    const m = /^NAS1149-?([A-Z])(N\d|\d\d)(\d\d)([A-Z]?)$/.exec(code);
    return m && { material: m[1], size: m[2], thick: m[3], fin: m[4] };
  },
  spec({ material, size, thick, fin }) {
    const an = NAS_SIZE[size];
    if (!an) return unknownSize(this);
    const mat = NAS_MATERIAL[material];
    const f = NAS_FINISH[fin];
    const look = mat && f ? finish(`${mat} ${f[0]}`, f[1] ?? BARE[material]) : unknownFinish();
    return washer(this, an, Number(thick) / 1000, look);
  },
};
