// Ferramentas comuns às famílias de peças padrão: código canônico, polegada → mm e o formato
// da especificação que a janela "Conferir peça" mostra.

export const NEUTRAL = "#9aa0a6"; // acabamento não identificado

export function normalizeCode(code) {
  return String(code ?? "")
    .toUpperCase()
    .replace(/[\u2010-\u2015\u2212\uFE63\uFF0D]/g, "-") // traços tipográficos e de largura total
    .replace(/\s+/g, "");
}

export const inch = (v) => v * 25.4;

export const finish = (label, color) => ({ label, color, known: true });
export const unknownFinish = () => ({ label: "Acabamento não identificado", color: NEUTRAL, known: false });

// Especificação pronta (medidas já em mm).
export function okSpec(family, { kind, dims, dimLabels, finish: fin, approx = [], name, thread }) {
  const spec = { status: "ok", family: family.id, label: name ?? family.label, kind, dims, dimLabels, finish: fin, approx };
  return thread ? { ...spec, thread } : spec;
}

export const unknownSize = (family) => ({ status: "unknownSize", family: family.id, label: family.label });

// Roscas unificadas (ASME B1.1): código de 3-4 dígitos → [nome, diâmetro nominal em polegadas].
export const THREADS = {
  440: ["4-40", 0.112],
  632: ["6-32", 0.138],
  832: ["8-32", 0.164],
  1024: ["10-24", 0.19],
  1032: ["10-32", 0.19],
  428: ["1/4-28", 0.25],
  524: ["5/16-24", 0.3125],
  624: ["3/8-24", 0.375],
  720: ["7/16-20", 0.4375],
  820: ["1/2-20", 0.5],
  1216: ["3/4-16", 0.75],
};
// Dash curto usado por MS21042, AN310, AN3… (tamanho do parafuso) → código de rosca fina.
export const SHORT_DASH = { "04": 440, "06": 632, "08": 832, 3: 1032, 4: 428, 5: 524, 6: 624, 7: 720, 8: 820, 12: 1216 };
