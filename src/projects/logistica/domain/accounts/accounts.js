// Regras das contas: nome de usuário, senha, e-mail interno (o Supabase Auth precisa de um e-mail por
// conta; quem entra por usuário ganha um que ninguém vê e que não recebe mensagem) e textos.

// .invalid é reservado: ninguém pode registrar o domínio e receber e-mails destas contas
export const INTERNAL_DOMAIN = "usuarios.hangar-digital.invalid";

export const ROLE_TEXT = { admin: "Administrador", editor: "Editor", leitor: "Leitor" };
export const STATUS_TEXT = { pendente: "Aguardando aprovação", aprovado: "Aprovado", recusado: "Sem acesso" };

export const normalizeUsername = (raw) => String(raw ?? "").trim().toLowerCase();

// o mesmo padrão está no gatilho do banco (migração de contas)
export function usernameProblem(raw) {
  const name = normalizeUsername(raw);
  if (name.length < 3 || name.length > 20) return "Use de 3 a 20 caracteres.";
  if (!/^[a-z0-9._-]{3,20}$/.test(name)) return "Use só letras sem acento, números, ponto, _ ou -.";
  return null;
}

export function passwordProblem(pw, repeat) {
  if (String(pw ?? "").length < 8) return "A senha precisa de pelo menos 8 caracteres.";
  if (repeat !== undefined && repeat !== pw) return "As senhas não são iguais.";
  return null;
}

export const internalEmail = (username) => normalizeUsername(username) + "@" + INTERNAL_DOMAIN;
export const isInternalEmail = (email) => typeof email === "string" && email.toLowerCase().endsWith("@" + INTERNAL_DOMAIN);

// nome mostrado: o de exibição, senão o usuário, senão o começo do e-mail
export function accountLabel(profile, email) {
  if (profile?.display_name) return profile.display_name;
  if (profile?.username) return profile.username;
  return email ? email.split("@")[0] : "";
}

const ERRORS = [
  [/invalid login credentials/i, "Usuário ou senha errados."],
  [/already registered|duplicate key|already exists/i, "Este usuário já existe. Escolha outro."],
  [/failed to fetch|network|load failed/i, "Sem conexão. Tente de novo."],
];
export function authErrorText(error) {
  const msg = error?.message || "";
  return ERRORS.find(([re]) => re.test(msg))?.[1] ?? "Não deu certo. Tente de novo.";
}

// "agora", "há 5 min", "há 3 h", "há 2 dias" (pedido de acesso, último acesso)
export function timeAgo(when, now = new Date()) {
  if (!when) return "";
  const min = Math.floor((now.getTime() - new Date(when).getTime()) / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "há 1 dia" : `há ${d} dias`;
}
