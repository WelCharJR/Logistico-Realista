import { finish, inch, okSpec, unknownSize } from "../partCode.js";

// Brocas: DR-<fração> (DR-1/4) ou DR-<mm> (DR-3.2, DR-3,2MM, DR-3MM). Número inteiro sem "MM" é
// broca numerada (#30…) e ainda não é reconhecida. O diâmetro sai do código; comprimento total e
// do canal seguem um padrão genérico (aproximado) até o Wel passar as medidas exatas.

const approxLengths = (d) => {
  const total = Math.min(160, Math.max(35, 20 * d + 30));
  return { length: total, flute: total * 0.6 };
};

export const drill = {
  id: "DR",
  label: "Broca",
  match: (code) => {
    const frac = /^DR-(\d+)\/(\d+)(?:"|IN)?$/.exec(code);
    if (frac) return { mm: inch(Number(frac[1]) / Number(frac[2])) };
    const mm = /^DR-(\d+(?:[.,]\d+)?)(MM)?$/.exec(code);
    if (mm) return { mm: Number(mm[1].replace(",", ".")), numbered: !mm[2] && !/[.,]/.test(mm[1]) };
    return /^DR-/.test(code) ? { numbered: true } : null;
  },
  spec({ mm, numbered }) {
    if (numbered || !(mm > 0)) return unknownSize(this);
    return okSpec(this, {
      kind: "drill",
      name: `Broca ${Number(mm.toFixed(3))} mm`,
      dims: { diameter: mm, ...approxLengths(mm) },
      dimLabels: { diameter: "Diâmetro", length: "Comprimento total", flute: "Comprimento do canal" },
      finish: finish("Aço rápido (o acabamento varia com o fabricante)", "#8d9196"),
      approx: ["length", "flute"],
    });
  },
};
