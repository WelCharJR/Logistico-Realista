import { askFields } from "../common/dialogs.js";
import { toolLabel } from "../../domain/tools/toolbox.js";

// "De quem é a chapinha?" das ferramentas que passaram das 15 (domain/tools/badges.js).
// items: [{ key, tool }]. Devolve Map key -> nome ("" = sem nome), ou null se a pessoa desistiu.
export async function askBadges(items, suggestions, confirm = "Levar") {
  const one = items.length === 1;
  const answer = await askFields({
    title: one ? "Faltou 1 chapinha" : `Faltaram ${items.length} chapinhas`,
    body: `As suas 15 não bastam. De quem é a chapinha ${one ? "desta ferramenta" : "de cada ferramenta"}? Pode deixar em branco.`,
    fields: items.map((i) => ({ key: i.key, label: toolLabel(i.tool) })),
    placeholder: "Nome do dono da chapinha",
    suggestions,
    confirm,
  });
  return answer && new Map(items.map((i) => [i.key, (answer[i.key] || "").trim()]));
}
