// Tipos de broca do brocário, com as medidas de catálogo de cada norma. Servem para o
// comprimento padrão (ao escolher o tipo e o diâmetro) e para o 3D desenhar a broca de verdade:
// canaleta helicoidal com o comprimento da norma, haste lisa e a ponta no ângulo certo.
//
// Fontes (comprimento total / canaleta, mm): DIN 338 (helicoidal "jobber"), DIN 1897 (curta),
// DIN 340 (longa), NAS 907 tipo J (extensão aeronáutica 6" e 12", canaleta 1-5/8" ou 1-3/8"),
// DIN 6537 K (metal duro), DIN 333 A (broca de centro), DIN 212 D (alargador de máquina).

// [diâmetro, total, canaleta]
const DIN338 = [[1, 34, 12], [2, 49, 24], [3, 61, 33], [4, 75, 43], [5, 86, 52], [6, 93, 57], [8, 117, 75], [10, 133, 87], [13, 151, 101]];
const DIN1897 = [[1, 26, 6], [2, 38, 12], [3, 46, 16], [4, 55, 22], [5, 62, 26], [6, 66, 28], [8, 79, 37], [10, 89, 43], [13, 102, 51]];
const DIN340 = [[1, 56, 33], [2, 85, 56], [3, 100, 66], [3.3, 106, 69], [4, 119, 78], [5, 132, 87], [6, 139, 91], [8, 165, 109], [10, 184, 121], [13, 205, 134]];
const DIN6537K = [[1, 50, 9], [3, 62, 20], [6, 66, 28], [8, 79, 41], [10, 89, 47], [13, 102, 55]];
const DIN333 = [[1, 31.5, 3], [2, 40, 5], [2.5, 45, 6], [3.15, 50, 8], [4, 56, 10], [5, 63, 12]];
const DIN212 = [[1, 34, 5.5], [2, 49, 11], [3, 61, 15], [4, 75, 19], [5, 86, 23], [6, 93, 26], [8, 117, 33], [10, 133, 38], [12, 151, 44]]; // "flute" = parte de corte

const ext = (inches) => (d) => ({ l: Math.round(inches * 25.4), flute: d < 2.6 ? 35 : 41 }); // 1-3/8" até o #40, 1-5/8" acima

// finish: cor do aço no 3D. point: ângulo da ponta (graus). helix: ângulo da hélice (graus).
export const BIT_TYPES = {
  jobber: { label: "Helicoidal HSS", norm: "DIN 338", finish: "bright", point: 118, helix: 30, table: DIN338 },
  stub: { label: "Curta", norm: "DIN 1897", finish: "oxide", point: 118, helix: 30, table: DIN1897 },
  long: { label: "Longa", norm: "DIN 340", finish: "bright", point: 118, helix: 30, table: DIN340 },
  ext6: { label: 'Extensão 6"', norm: "NAS 907 J", finish: "straw", point: 135, helix: 30, length: ext(6) },
  ext12: { label: 'Extensão 12"', norm: "NAS 907 J", finish: "straw", point: 135, helix: 30, length: ext(12) },
  cobalt: { label: "Cobalto 135°", norm: "DIN 338 HSS-Co", finish: "bronze", point: 135, helix: 30, table: DIN338 },
  tin: { label: "Revestida TiN", norm: "DIN 338 TiN", finish: "gold", point: 118, helix: 30, table: DIN338 },
  carbide: { label: "Metal duro", norm: "DIN 6537 K", finish: "carbide", point: 140, helix: 30, table: DIN6537K },
  center: { label: "Broca de centro", norm: "DIN 333 A", finish: "bright", point: 118, helix: 0, table: DIN333, kind: "center" },
  countersink: { label: "Escareador 100°", norm: "piloto aeronáutico", finish: "bright", point: 100, helix: 0, kind: "countersink", length: () => ({ l: 45, flute: 8 }) },
  // Alargador de máquina: 6 canaletas retas, chanfro de entrada de 45° (ponta quase plana) e pescoço.
  reamer: { label: "Alargador H7", norm: "DIN 212 D", finish: "bright", point: 90, helix: 0, table: DIN212, kind: "reamer" },
};

export const typeOf = (t) => (t in BIT_TYPES ? t : "jobber");

function lerp(table, d) {
  if (d <= table[0][0]) return [table[0][1], table[0][2]];
  for (let i = 1; i < table.length; i++) {
    const [d1, l1, f1] = table[i];
    if (d <= d1) {
      const [d0, l0, f0] = table[i - 1];
      const k = (d - d0) / (d1 - d0);
      return [l0 + (l1 - l0) * k, f0 + (f1 - f0) * k];
    }
  }
  const last = table[table.length - 1];
  return [last[1], last[2]];
}

// Comprimento total e da canaleta (mm, inteiros) de catálogo para o tipo e o diâmetro.
export function standardLength(type, d) {
  const t = BIT_TYPES[typeOf(type)];
  if (t.length) return t.length(d);
  const [l, flute] = lerp(t.table, d);
  return { l: Math.round(l), flute: Math.round(flute) };
}

// Brocas numeradas usadas em rebitagem (polegada "wire gauge") → diâmetro em mm.
const WIRE = [["#51", 1.7], ["#41", 2.44], ["#40", 2.49], ["#31", 3.05], ["#30", 3.26], ["#21", 4.04], ["#20", 4.09], ["#12", 4.8], ["#11", 4.85], ["#10", 4.91], ["F", 6.53], ["P", 8.2]];
export const wireMm = (name) => WIRE.find(([n]) => n === String(name).toUpperCase())?.[1] ?? null;
export const wireOf = (d) => WIRE.find(([, mm]) => Math.abs(mm - d) < 0.006)?.[0] || null;

// Forma para o 3D, em metros: o que a cena precisa para desenhar a broca.
// kind: "twist" | "center" | "countersink" | "reamer"; flute: comprimento da canaleta (nunca mais que 80% da
// broca); body: diâmetro do corpo (broca de centro e escareador, maiores que o piloto).
export function bitShape(bit) {
  const key = typeOf(bit.t);
  const t = BIT_TYPES[key];
  const length = bit.l / 1000;
  const radius = bit.d / 2000;
  const flute = Math.min(standardLength(key, bit.d).flute / 1000, length * 0.8);
  const base = { type: key, kind: t.kind || "twist", finish: t.finish, point: t.point, helix: t.helix, length, radius, flute };
  if (t.kind === "center") return { ...base, body: Math.max(bit.d * 2.5, 3.15) / 1000 };
  if (t.kind === "countersink") return { ...base, angle: 100, body: Math.max(9.5, bit.d * 3) / 1000 };
  return base;
}
