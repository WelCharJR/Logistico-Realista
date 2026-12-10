// Brocário: caixa de brocas. Duas fileiras de furos; cada broca fica em pé no seu furo e a etiqueta
// embaixo do furo mostra o diâmetro e o comprimento (mm). A tampa tem dobradiça no fundo e vidro.
// Estrutura: { id: "BRO-NN", name, x, z, rotation, bits: [{ id: "1".."12", d, l }] }
// d = diâmetro em mm (null = furo vazio); l = comprimento em mm.

export const BROCARIO = {
  w: 0.74, // largura da caixa
  d: 0.38, // profundidade
  h: 0.075, // altura da caixa (a tampa é mais alta que ela)
  lidH: 0.2, // altura da tampa (cobre as brocas e o vidro fica em cima)
  wall: 0.012,
  cols: 6,
  rows: 2,
  padX: 0.05, // folga lateral até o primeiro furo
  padZ: 0.085, // distância do centro até cada fileira
  hole: 0.0125, // raio do furo
  minD: 1, // diâmetro mínimo da broca (mm)
  maxD: 13,
  minL: 40, // comprimento mínimo (mm)
  maxL: 300,
  defaultL: 100,
};

export const holes = BROCARIO.cols * BROCARIO.rows;

export const holeIds = () => Array.from({ length: holes }, (_, i) => String(i + 1));

// Brocas de uma caixa nova: medidas comuns de aço rápido (os dois últimos furos ficam vazios).
const DEFAULT = [
  [2, 49],
  [2.5, 57],
  [3, 61],
  [3.5, 70],
  [4, 75],
  [4.5, 80],
  [5, 86],
  [6, 93],
  [8, 117],
  [10, 133],
  null,
  null,
];

export const mm = (v) => String(v).replace(".", ",");

// Posição do furo no plano da caixa (x para os lados, z para a frente) e a da etiqueta, logo à
// frente do furo. Fileira 0 = da frente (+z).
export function holeSpot(id) {
  const i = Math.max(0, Math.min(holes - 1, Number(id) - 1 || 0));
  const col = i % BROCARIO.cols;
  const row = Math.floor(i / BROCARIO.cols);
  const stepX = (BROCARIO.w - 2 * BROCARIO.padX) / (BROCARIO.cols - 1);
  const x = -BROCARIO.w / 2 + BROCARIO.padX + col * stepX;
  const z = row === 0 ? BROCARIO.padZ : -BROCARIO.padZ;
  return { x, z, col, row };
}

export const labelSpot = (id) => {
  const s = holeSpot(id);
  return { x: s.x, z: s.z + 0.032 }; // mesmo x do furo, logo à frente dele
};

// Etiqueta curta do furo: "4,8 × 120" (diâmetro × comprimento em mm).
export const bitLabel = (d, l) => (d ? mm(d) + " × " + mm(l) : "");
// Texto da etiqueta para a lista e o cartão.
export const bitText = (d, l) => (d ? "Ø" + mm(d) + " mm · " + mm(l) + " mm" : "vazio");

const text = (v) => (typeof v === "string" ? v : "");
const pad = (n) => String(n).padStart(2, "0");
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const num = (v) => (Number.isFinite(v) ? v : 0);

const yesBit = (d, l) => ({ d, l: Number.isFinite(l) && l > 0 ? clamp(l, BROCARIO.minL, BROCARIO.maxL) : BROCARIO.defaultL });

const bitFrom = (raw) => {
  const d = Number(raw?.d);
  if (!Number.isFinite(d) || d <= 0) return { d: null, l: null };
  return yesBit(clamp(d, BROCARIO.minD, BROCARIO.maxD), Number(raw?.l));
};

const defaultBits = () =>
  holeIds().map((id, i) => {
    const made = DEFAULT[i];
    return made ? { id, ...yesBit(made[0], made[1]) } : { id, d: null, l: null };
  });

export const emptyBrocario = (id, name, x = 0, z = 0) => ({
  id,
  name,
  x,
  z,
  rotation: 0,
  bits: defaultBits(),
});

export function nextBrocarioId(list) {
  const used = new Set((list || []).map((b) => b.id));
  let n = 1;
  while (used.has("BRO-" + pad(n))) n++;
  return "BRO-" + pad(n);
}

export function normalizeBrocario(raw) {
  const saved = Array.isArray(raw?.bits) ? raw.bits : [];
  return {
    ...raw,
    id: text(raw?.id),
    name: text(raw?.name),
    x: num(raw?.x),
    z: num(raw?.z),
    rotation: Number(raw?.rotation) || 0,
    bits: holeIds().map((id) => {
      const found = saved.find((b) => b?.id === id);
      return { id, ...(found ? bitFrom(found) : { d: null, l: null }) };
    }),
  };
}

// Dados crus de um backup: recusa o que a normalização esconderia (furo faltando, medida inválida).
export function validBrocario(raw) {
  if (!raw || typeof raw.id !== "string" || typeof raw.name !== "string") return false;
  if (!Number.isFinite(raw.x) || !Number.isFinite(raw.z)) return false;
  if (!Array.isArray(raw.bits) || raw.bits.length !== holes) return false;
  const ids = new Set();
  for (const bit of raw.bits) {
    if (!bit || typeof bit.id !== "string" || ids.has(bit.id)) return false;
    ids.add(bit.id);
    if (bit.d == null) continue;
    if (!Number.isFinite(bit.d) || bit.d < BROCARIO.minD || bit.d > BROCARIO.maxD) return false;
    if (!Number.isFinite(bit.l) || bit.l < BROCARIO.minL || bit.l > BROCARIO.maxL) return false;
  }
  return true;
}

export const filledBits = (brocario) => (brocario?.bits || []).filter((b) => b.d);
