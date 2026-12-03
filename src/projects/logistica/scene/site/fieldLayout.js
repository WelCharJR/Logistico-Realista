// Plantações em volta da fábrica (como nas fotos aéreas de Gavião Peixoto): faixas de cana, soja,
// pasto, terra vermelha recém-arada e matas de eucalipto, numa grade levemente girada.
// Puro e determinístico (mesma semente, mesmas faixas) para poder testar sem navegador.

export const FIELD_COLORS = {
  cane: ["#6b8a48", "#738f4e", "#7d9656"],
  soy: ["#86985a", "#8f9e62"],
  pasture: ["#8a9663", "#929b6b", "#7f8d5c"],
  dry: ["#a59c6e", "#9c9064"],
  soil: ["#94694d", "#8a6148", "#9c7357"],
  forest: ["#4a6340", "#516b45"],
};
const KINDS = [
  ["cane", 0.32],
  ["pasture", 0.22],
  ["soy", 0.16],
  ["soil", 0.08],
  ["dry", 0.14],
  ["forest", 0.08],
];

// Gerador pseudoaleatório pequeno (mulberry32).
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickKind(r) {
  let acc = 0;
  for (const [kind, p] of KINDS) {
    acc += p;
    if (r < acc) return kind;
  }
  return KINDS[0][0];
}

// Faixas numa grade de `cols` × `rows` células (coordenadas 0..1 do quadro), cada célula dividida
// em 1–3 talhões paralelos. Devolve [{ x, y, w, h, kind, color }].
export function fieldLayout(seed = 7, { cols = 14, rows = 14 } = {}) {
  const rand = rng(seed);
  const out = [];
  const cw = 1 / cols;
  const ch = 1 / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const parts = 1 + Math.floor(rand() * 3);
      const vertical = rand() < 0.5;
      for (let k = 0; k < parts; k++) {
        const kind = pickKind(rand());
        const shades = FIELD_COLORS[kind];
        const color = shades[Math.floor(rand() * shades.length)];
        const x = i * cw + (vertical ? (k * cw) / parts : 0);
        const y = j * ch + (vertical ? 0 : (k * ch) / parts);
        out.push({ x, y, w: vertical ? cw / parts : cw, h: vertical ? ch : ch / parts, kind, color });
      }
    }
  }
  return out;
}
