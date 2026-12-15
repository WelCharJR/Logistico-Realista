// Tipos de ferramenta do gaveteiro e as medidas de cada uma deitada na gaveta (metros):
// w = lado comprido (eixo x da gaveta), d = fundo, h = altura. Os modelos 3D são ajustados a isso.

const size = (w, d, h) => ({ w, d, h });

export const TOOL_TYPES = {
  furadeira: { label: "Furadeira", sizes: { compacta: size(0.2, 0.16, 0.055), grande: size(0.26, 0.2, 0.075) }, calibrates: false, calibrationDays: null },
  martelete: { label: "Martelete", sizes: { compacta: size(0.2, 0.15, 0.055), grande: size(0.28, 0.19, 0.08) }, calibrates: false, calibrationDays: null },
  // martelete pneumático de rebitar, pela classe de rebite (2X, 3X, 4X); deitado de lado na gaveta
  "martelete-rebite": {
    label: "Martelete de rebite",
    sizes: { "2x": size(0.17, 0.14, 0.045), "3x": size(0.2, 0.155, 0.05), "4x": size(0.235, 0.165, 0.055) },
    defaultSize: "3x",
    calibrates: false,
    calibrationDays: null,
  },
  // caixa dos estampos (cabeças) do martelete de rebite, haste .401", com espuma de sombras:
  // 4 universais AN470 (3/32", 1/8", 5/32", 3/16") de 3-1/2", um universal 1/8" de 5-1/2" e
  // dois planos (face de 1") de 2-1/2" e 3"
  "caixa-estampos": { label: "Caixa de estampos", sizes: { unica: size(0.25, 0.17, 0.05) }, calibrates: false, calibrationDays: null },
  // squeezer: rebitadeira pneumática de compressão (garfo em C), deitado de lado na gaveta
  squeezer: { label: "Squeezer (rebitadeira de compressão)", sizes: { unica: size(0.26, 0.12, 0.05) }, calibrates: false, calibrationDays: null },
  // caixa dos sets do squeezer (haste de 3/16"): 4 copos MS20470 e 4 planos (3/8" e 1/2")
  "caixa-squeezer": { label: "Caixa de sets do squeezer", sizes: { unica: size(0.17, 0.09, 0.035) }, calibrates: false, calibrationDays: null },
  parafusadeira: { label: "Parafusadeira", sizes: { compacta: size(0.17, 0.15, 0.05), grande: size(0.22, 0.19, 0.07) }, calibrates: false, calibrationDays: null },
  torquimetro: { label: "Torquímetro", sizes: { unica: size(0.42, 0.05, 0.035) }, calibrates: true, calibrationDays: 180 },
  "chave-mandril": { label: "Chave de mandril", sizes: { unica: size(0.11, 0.045, 0.02) }, calibrates: false, calibrationDays: null },
  "martelo-borracha": { label: "Martelo de borracha", sizes: { unica: size(0.3, 0.1, 0.055) }, calibrates: false, calibrationDays: null },
  "tesoura-chapa": { label: "Tesoura de chapa", sizes: { unica: size(0.25, 0.085, 0.03) }, calibrates: false, calibrationDays: null },
  // alicate de tirar colar de Hi-Lok
  "alicate-hilok": { label: "Alicate de Hi-Lok", sizes: { unica: size(0.22, 0.07, 0.03) }, calibrates: false, calibrationDays: null },
};

// Tipo que esta versão não conhece (backup de uma versão futura): caixa genérica.
export const GENERIC_SIZE = size(0.15, 0.08, 0.04);

export const isKnownType = (type) => Object.prototype.hasOwnProperty.call(TOOL_TYPES, type);

export function defaultSize(type) {
  const sizes = TOOL_TYPES[type]?.sizes;
  if (!sizes) return "unica";
  return sizes.grande ? "grande" : TOOL_TYPES[type].defaultSize || Object.keys(sizes)[0];
}

export function toolSize(tool) {
  const sizes = isKnownType(tool?.type) ? TOOL_TYPES[tool.type].sizes : null;
  if (!sizes) return GENERIC_SIZE;
  return sizes[tool.size] || sizes[defaultSize(tool.type)];
}
