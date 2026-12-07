// Ferramentas comuns às famílias de peças padrão: código canônico, polegada → mm e o formato
// da especificação que a janela "Conferir peça" mostra.

export const NEUTRAL = "#9aa0a6"; // acabamento não identificado

export function normalizeCode(code) {
  return String(code ?? "")
    .toUpperCase()
    .replace(/[‐-―−]/g, "-")
    .replace(/\s+/g, "");
}

export const inch = (v) => v * 25.4;

export const finish = (label, color) => ({ label, color, known: true });
export const unknownFinish = () => ({ label: "Acabamento não identificado", color: NEUTRAL, known: false });

// Especificação pronta (medidas já em mm).
export function okSpec(family, { kind, dims, dimLabels, finish: fin, approx = [], name }) {
  return { status: "ok", family: family.id, label: name ?? family.label, kind, dims, dimLabels, finish: fin, approx };
}

export const unknownSize = (family) => ({ status: "unknownSize", family: family.id, label: family.label });
