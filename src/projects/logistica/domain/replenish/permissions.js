// Quem pode o quê na fila. `state` vem de editState: "local" | "editor" | "not-editor" | outro (sem acesso).
// Ações: request (pedir) · cancel (cancelar) · attend (atender/recolher) · combos (combinar recorrentes).
export function can(state, action, request, me) {
  if (state === "local" || state === "editor") return true;
  if (state !== "not-editor") return false;
  if (action === "request") return true;
  if (action === "cancel") return !!request && request.status === "aberto" && !!me && request.requester === me;
  return false;
}
