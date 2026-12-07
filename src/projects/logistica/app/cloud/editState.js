// Quem pode editar: sem nuvem configurada, todos (como sempre); com nuvem, só quem entrou com um
// e-mail da lista de editores. "checking": entrou e a lista ainda está sendo conferida.
export function editState({ configured, session, isEditor }) {
  if (!configured) return "local";
  if (!session) return "viewer";
  if (isEditor == null) return "checking";
  return isEditor ? "editor" : "not-editor";
}
export const canEdit = (state) => state === "local" || state === "editor";
// A nuvem só é lida por quem entrou (a leitura anônima foi fechada no banco).
export const cloudOpen = (state) => state === "editor" || state === "not-editor" || state === "checking";
// A nuvem fechou nesta sessão (saiu da conta ou a sessão venceu): a cópia da fábrica de todos sai do aparelho.
export const closedNow = (wasOpen, isOpen) => wasOpen && !isOpen;
