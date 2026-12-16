// Aviso de quando duas pessoas mexeram no mesmo prédio (ou no pátio) ao mesmo tempo e o envio juntou
// as duas versões (app/cloud/cloudMerge.js). conflicts: rótulos do merge3 ("kanbans K-01", "hall.width").
const KEYS = { hall: "medidas", site: "pátio", name: "nome" };
const LISTS = { kanbans: "kanbans", areas: "áreas", paths: "caminhos", cabinets: "gaveteiros", rooms: "salas" };
function itemOf(label) {
  if (label === "posição na lista") return label;
  if (label.endsWith(" (ordem)")) return `ordem dos ${LISTS[label.split(" ")[0]] ?? "itens"}`;
  return label.includes(" ") ? label.split(" ").slice(1).join(" ") : KEYS[label.split(".")[0]] ?? "configurações";
}

export function mergeText({ where, by, conflicts, lost }) {
  const who = by || "Outra pessoa";
  if (!conflicts.length) return `${who} também mexeu no ${where} agora há pouco; as mudanças dos dois foram juntadas.`;
  const items = [...new Set(conflicts.map(itemOf))];
  const list = items.slice(0, 3).join(", ") + (items.length > 3 ? ` e mais ${items.length - 3}` : "");
  return lost
    ? `${who} mexeu nas mesmas coisas que você no ${where} (${list}) enquanto você estava sem conexão; nelas ficou a versão da nuvem (a sua foi guardada num backup) e o resto foi juntado.`
    : `${who} mexeu nas mesmas coisas que você no ${where} (${list}); ficou a sua versão nelas e o resto foi juntado.`;
}

// Sem a versão de partida (pendente antigo) não dá para juntar: fica a da nuvem e a local vai para backup.
export const conflictText = ({ where, by }) =>
  `O ${where} foi alterado por ${by || "Outra pessoa"} antes de as suas mudanças nele subirem; ficou a versão da nuvem e as suas foram guardadas num backup.`;
