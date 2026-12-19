// O que a caixa de ferramentas tem agora, para o botão e o menu. Separada ainda sem registro vem
// antes (com a caixa fechada ninguém lembra dela); depois, quantas estão com a pessoa.
//   { isOpen, label: o que o botão faz, n, note, alert }
export function toolboxNote(toolbox) {
  const { drafts, mine } = toolbox.summary;
  const isOpen = toolbox.view !== "fechada";
  const alert = drafts > 0 && !isOpen;
  const n = alert ? drafts : Math.max(0, mine);
  return { isOpen, alert, n, label: isOpen ? "Fechar caixa" : "Abrir caixa", note: !n ? "" : alert ? `${n} ainda ${n === 1 ? "não registrada" : "não registradas"}` : `${n} com você` };
}
