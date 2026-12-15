// Só ver (nuvem sem acesso de edição): a mudança não passa. next pode ser valor ou função (setState).
export const guardedUpdate = (readOnly, prev, next) => (readOnly ? prev : typeof next === "function" ? next(prev) : next);
// Quem pode o quê, pelo perfil da conta (situação e papel, ver useAuth): sem nuvem configurada, todos
// editam (como sempre). profile: undefined enquanto é lido (e nada guardado no aparelho) → "checking";
// null (entrou e não tem perfil) → tratado como pendente.
export function editState({ configured, session, profile }) {
  if (!configured) return "local";
  if (!session) return "viewer";
  if (profile === undefined) return "checking";
  if (profile?.status === "recusado") return "rejected";
  if (profile?.status !== "aprovado") return "pending";
  if (profile.role === "admin") return "admin";
  return profile.role === "editor" ? "editor" : "not-editor"; // "not-editor" = leitor
}
export const canEdit = (state) => state === "local" || state === "editor" || state === "admin";
export const isAdmin = (state) => state === "admin";
// A nuvem só é lida por contas aprovadas (o banco recusa as outras).
export const cloudOpen = (state) => state === "editor" || state === "admin" || state === "not-editor";
// A nuvem fechou nesta sessão (saiu da conta, perdeu o acesso ou a sessão venceu): a cópia da fábrica de todos sai do aparelho.
export const closedNow = (wasOpen, isOpen) => wasOpen && !isOpen;
export const deniedText = (id) => `Você não tem mais permissão para editar; a mudança em ${id} não foi salva na nuvem e foi guardada num backup.`;
// A nuvem fechou com mudanças guardadas que não subiram: sem ter escolhido sair (perdeu o acesso),
// elas vão para um arquivo de backup antes de saírem do aparelho.
export const backupOnClose = ({ pending, leaving }) => pending > 0 && !leaving;
export const lostAccessText = (n) => `Sua conta perdeu o acesso à fábrica; ${n} mudança(s) que não subiram foram guardadas num backup.`;
