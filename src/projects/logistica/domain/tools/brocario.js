import { standardLength, typeOf } from "./bitTypes.js";
// Brocário: caixa de brocas. Duas fileiras de furos; cada broca fica em pé no seu furo e a etiqueta
// embaixo do furo mostra o diâmetro e o comprimento (mm). A tampa tem dobradiça no fundo e vidro.
// Estrutura: { id: "BRO-NN", name, x, z, rotation, cols, on, bits: [{ id: "1".."N", d, l, s }] }
// d = diâmetro em mm (null = furo vazio); l = comprimento em mm; s = situação (null = ok, "falta",
// "quebrada"). cols = furos por fileira (4, 6, 8 ou 10; a caixa alarga). on = id do armário
// pescador em que ele está em cima (null = no chão; em cima, segue o armário).

export const BROCARIO = {
  // medida de um brocário de verdade (12 brocas ≈ 28 × 15 cm), não um móvel
  w: 0.285, // largura da caixa (6 colunas)
  d: 0.15, // profundidade
  h: 0.035, // altura da caixa (a tampa é mais alta que ela)
  lidH: 0.17, // altura da tampa (cobre as brocas de pé e o vidro fica em cima)
  wall: 0.006,
  cols: 6,
  rows: 2,
  padX: 0.03, // folga lateral até o primeiro furo
  step: 0.045, // distância entre furos da mesma fileira
  colsOptions: [4, 6, 8, 10],
  padZ: 0.04, // distância do centro até cada fileira
  hole: 0.008, // raio máximo do furo
  minD: 1, // diâmetro mínimo da broca (mm)
  maxD: 13,
  minL: 25, // comprimento mínimo (mm): broca de centro
  maxL: 320, // extensão aeronáutica de 12" = 305 mm
  defaultL: 100,
};

export const holes = BROCARIO.cols * BROCARIO.rows;

// Vista de perto (câmera): de frente, mirando a altura das etiquetas; a distância cresce com a largura.
// (0,85 m é o mais perto que a câmera chega; a caixa de 12 brocas cabe inteira com a tampa aberta)
export const BROCARIO_VIEW = { y: 0.07, radiusFor: (cols) => Math.max(0.85, 0.5 + widthOf(cols) * 1.3) };

export const BIT_STATES = { falta: "Faltando", quebrada: "Quebrada" };

const colsOf = (cols) => (BROCARIO.colsOptions.includes(Number(cols)) ? Number(cols) : BROCARIO.cols);
// Largura da caixa: cresce com as colunas (6 colunas = a medida padrão).
export const widthOf = (cols = BROCARIO.cols) => 2 * BROCARIO.padX + (colsOf(cols) - 1) * BROCARIO.step;

export const holeIds = (cols = BROCARIO.cols) => Array.from({ length: colsOf(cols) * BROCARIO.rows }, (_, i) => String(i + 1));

// Brocas de uma caixa nova: as da rebitagem (#40, #30, #21, #11) nos 11 tipos, com o comprimento
// de catálogo de cada um ([diâmetro, tipo]).
const DEFAULT = [
  [2.49, "ext6"],
  [3.26, "ext6"],
  [2.49, "cobalt"],
  [3.26, "reamer"],
  [4.04, "jobber"],
  [4.85, "tin"],
  [6, "stub"],
  [3.3, "long"],
  [5, "carbide"],
  [2.5, "center"],
  [3.26, "countersink"],
  [3.26, "ext12"],
];

export const mm = (v) => String(v).replace(".", ",");

// Posição do furo no plano da caixa (x para os lados, z para a frente) e a da etiqueta, logo à
// frente do furo. Fileira 0 = da frente (+z).
export function holeSpot(id, cols = BROCARIO.cols) {
  const c = colsOf(cols);
  const i = Math.max(0, Math.min(c * BROCARIO.rows - 1, Number(id) - 1 || 0));
  const col = i % c;
  const row = Math.floor(i / c);
  const x = -widthOf(c) / 2 + BROCARIO.padX + col * BROCARIO.step;
  const z = row === 0 ? BROCARIO.padZ : -BROCARIO.padZ;
  return { x, z, col, row };
}

export const labelSpot = (id, cols) => {
  const s = holeSpot(id, cols);
  return { x: s.x, z: s.z + 0.017 }; // mesmo x do furo, logo à frente dele
};

// Furo sob um ponto do plano da caixa (x, z locais), contando a etiqueta à frente: a coluna mais
// perto e a fileira pelo lado (frente = z ≥ 0). Fora da caixa: null.
export function holeAt(x, z, cols = BROCARIO.cols) {
  const c = colsOf(cols);
  const col = Math.round((x + widthOf(c) / 2 - BROCARIO.padX) / BROCARIO.step);
  if (col < 0 || col >= c || Math.abs(z) > BROCARIO.d / 2) return null;
  return String((z >= 0 ? 0 : c) + col + 1);
}

// Etiqueta curta do furo: "4,8 × 120" (diâmetro × comprimento em mm).
export const bitLabel = (d, l) => (d ? mm(d) + " × " + mm(l) : "");
// Texto da etiqueta para a lista e o cartão.
export const bitText = (d, l) => (d ? "Ø" + mm(d) + " mm · " + mm(l) + " mm" : "vazio");

const text = (v) => (typeof v === "string" ? v : "");
const pad = (n) => String(n).padStart(2, "0");
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const num = (v) => (Number.isFinite(v) ? v : 0);

// Sem comprimento, vem o de catálogo do tipo (DIN 338 para as antigas, sem tipo).
const yesBit = (d, l, t) => ({ d, l: Number.isFinite(l) && l > 0 ? clamp(l, BROCARIO.minL, BROCARIO.maxL) : standardLength(t, d).l, t: typeOf(t) });

const stateOf = (s) => (s in BIT_STATES ? s : null);
const bitFrom = (raw) => {
  const d = Number(raw?.d);
  if (!Number.isFinite(d) || d <= 0) return { d: null, l: null, s: null, t: null };
  return { ...yesBit(clamp(d, BROCARIO.minD, BROCARIO.maxD), Number(raw?.l), raw?.t), s: stateOf(raw?.s) };
};

const defaultBits = () =>
  holeIds().map((id, i) => {
    const made = DEFAULT[i];
    return made ? { id, ...yesBit(made[0], null, made[1]), s: null } : { id, d: null, l: null, s: null, t: null };
  });

export const emptyBrocario = (id, name, x = 0, z = 0) => ({
  id,
  name,
  x,
  z,
  rotation: 0,
  cols: BROCARIO.cols,
  on: null,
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
  const cols = colsOf(raw?.cols);
  return {
    ...raw,
    id: text(raw?.id),
    name: text(raw?.name),
    x: num(raw?.x),
    z: num(raw?.z),
    rotation: Number(raw?.rotation) || 0,
    cols,
    on: typeof raw?.on === "string" && raw.on ? raw.on : null,
    bits: holeIds(cols).map((id) => {
      const found = saved.find((b) => b?.id === id);
      return { id, ...(found ? bitFrom(found) : { d: null, l: null, s: null, t: null }) };
    }),
  };
}

// Dados crus de um backup: recusa o que a normalização esconderia (furo faltando, medida inválida).
export function validBrocario(raw) {
  if (!raw || typeof raw.id !== "string" || typeof raw.name !== "string") return false;
  if (!Number.isFinite(raw.x) || !Number.isFinite(raw.z)) return false;
  if (raw.cols != null && !BROCARIO.colsOptions.includes(raw.cols)) return false;
  if (raw.on != null && typeof raw.on !== "string") return false;
  if (!Array.isArray(raw.bits) || raw.bits.length !== colsOf(raw.cols) * BROCARIO.rows) return false;
  const ids = new Set();
  for (const bit of raw.bits) {
    if (!bit || typeof bit.id !== "string" || ids.has(bit.id)) return false;
    ids.add(bit.id);
    if (bit.s != null && !(bit.s in BIT_STATES)) return false;
    if (bit.t != null && typeof bit.t !== "string") return false; // tipo que não existe (versão nova) vira helicoidal
    if (bit.d == null) continue;
    if (!Number.isFinite(bit.d) || bit.d < BROCARIO.minD || bit.d > BROCARIO.maxD) return false;
    if (!Number.isFinite(bit.l) || bit.l < BROCARIO.minL || bit.l > BROCARIO.maxL) return false;
  }
  return true;
}

export const filledBits = (brocario) => (brocario?.bits || []).filter((b) => b.d);

// Onde o brocário está: em cima do armário pescador (segue a posição e o giro dele) ou no chão.
export function placeOf(b, layout) {
  const on = (b?.on && (layout?.pescadores || []).find((p) => p.id === b.on)) || null;
  return on ? { x: on.x, z: on.z, rotation: on.rotation || 0, on } : { x: b.x, z: b.z, rotation: b.rotation || 0, on: null };
}

// Armário pescador saiu: os brocários em cima dele ficam no chão, onde o armário estava.
export const dropFrom = (brocarios, pescador) =>
  brocarios && pescador ? brocarios.map((b) => (b.on === pescador.id ? { ...b, on: null, x: pescador.x, z: pescador.z, rotation: pescador.rotation || 0 } : b)) : brocarios;
