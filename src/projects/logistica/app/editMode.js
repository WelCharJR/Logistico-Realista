// Modo editar lembrado por aparelho (só no PC): quem edita abre já editando; o resto abre em
// consulta, sem as ferramentas de montar o hangar. Sem armazenamento: abre em consulta.
const KEY = "logistico:edit-mode";

export function storedEdit() {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function rememberEdit(on) {
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* navegador sem armazenamento */ }
}
