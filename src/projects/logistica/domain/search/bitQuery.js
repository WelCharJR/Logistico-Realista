import { wireMm } from "../tools/bitTypes.js";

// O que uma busca pede do brocário: { types, d, wire, state } ou null (a busca não é de broca).
//   "broca 4,5", "ø4.5", "4,5 mm"            → pela medida
//   "#30", "broca #30", "#F", "broca #P"      → broca numerada/letrada da rebitagem (fio)
//   "alargador", "escareador #30", "cobalto 3,26", "broca longa", "extensão 12" → pelo tipo
//   "broca faltando", "alargador quebrado"    → pela situação
//   "broca", "brocas", "brocário"             → todas as brocas dos brocários
// Número solto ("30", "parafuso #10-32") fica para os códigos de material.

const plain = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase().trim();

// Tipos que a palavra sozinha já diz que é broca, e os que precisam de "broca" junto (palavras comuns).
const ALONE = [
  [/\balargador(es)?\b/, ["reamer"]],
  [/\bescareador(es)?\b/, ["countersink"]],
  [/\bbrocas? de centro\b/, ["center"]],
  [/\bcobalto\b/, ["cobalt"]],
  [/\bmetal duro\b/, ["carbide"]],
  [/\bextens(ao|oes)\s*(de\s*)?12(?![.,]?\d)/, ["ext12"]],
  [/\bextens(ao|oes)\s*(de\s*)?6(?![.,]?\d)/, ["ext6"]],
];
const WITH_BROCA = [
  [/\bextens(ao|oes)\b/, ["ext6", "ext12"]],
  [/\blongas?\b/, ["long"]],
  [/\bcurtas?\b/, ["stub"]],
  [/\b(helicoidal|hss)\b/, ["jobber"]],
  [/\b(tin|titanio|revestidas?)\b/, ["tin"]],
];

// O que pode sobrar numa busca de broca além do tipo: medida ("6 × 100", "1/4"), fio, ângulo,
// "mm", "pol", "de", "para", situação.
const EXTRA = /#\s*(\d+|[a-z])\b|\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?\s*(mm|°)?|[ø⌀"×x/]|\b(de|do|da|para|com|ok|h7|mm|graus?|pol(egadas?)?|falt\w*|quebr\w*)\b/g;

function typesOf(q) {
  const broca = /\bbrocas?\b/.test(q);
  for (const [re, types] of ALONE) {
    if (!re.test(q)) continue;
    const rest = q.replace(re, " ");
    // "pastilha metal duro", "alargador pneumático": outra coisa (material ou ferramenta), não broca
    if (!broca && rest.replace(EXTRA, " ").trim()) return null;
    return { types, rest };
  }
  if (!broca) return null;
  for (const [re, types] of WITH_BROCA) if (re.test(q)) return { types, rest: q.replace(re, " ") };
  return null;
}

const MAX_D = 13; // maior broca do brocário (mm)

// "#30" / "#f": diâmetro do fio, se existir na tabela.
const wireOfText = (w) => wireMm(/^\d+$/.test(w) ? "#" + w : w);

export function bitQuery(query) {
  const q = plain(query);
  if (!q) return null;
  const state = /falt/.test(q) ? "falta" : /quebr/.test(q) ? "quebrada" : null;
  if (/^(brocas?|brocarios?)$/.test(q)) return { types: null, d: null, wire: false, state: null }; // todas
  const typed = typesOf(q);
  if (typed) {
    const rest = typed.rest.replace(/\bh7\b/g, " "); // tolerância do alargador, não medida
    const w = rest.match(/#\s*(\d+|[a-z])\b/);
    // número que não é ângulo ("escareador 100°"); acima de 13 mm, só se for o número do fio ("alargador 30")
    const frac = !w && rest.match(/(\d+)\s*\/\s*(\d+)/); // 1/4" = 6,35 mm
    const n = !w && !frac && rest.match(/(\d+(?:[.,]\d+)?)(?!\s*°|[.,]?\d)/);
    const v = frac ? Math.round((frac[1] / frac[2]) * 25.4 * 100) / 100 : n ? Number(n[1].replace(",", ".")) : null;
    const wire = w ? wireOfText(w[1]) : v > MAX_D && Number.isInteger(v) ? wireOfText(String(v)) : null;
    if (w && !wire) return null; // "#7" que não é broca da tabela
    return { types: new Set(typed.types), d: wire ?? (v != null && v <= MAX_D ? v : null), wire: Boolean(wire), state };
  }
  // sem tipo: as regras de antes (medida, fio ou situação, sempre com "broca" ou "ø")
  const hit = q.match(/^#\s*(\d+|[a-z])$/) || q.match(/broca\s*#\s*(\d+|[a-z])\b/);
  const wire = hit ? wireOfText(hit[1]) : null;
  const sized = wire ? null : q.match(/(?:broca|ø|⌀)\s*(\d+(?:[.,]\d+)?)/) || q.match(/^(\d+(?:[.,]\d+)?)\s*mm$/);
  if (!wire && !sized && !(state && /broca/.test(q))) return null;
  return { types: null, d: wire ?? (sized ? Number(sized[1].replace(",", ".")) : null), wire: Boolean(wire), state };
}
