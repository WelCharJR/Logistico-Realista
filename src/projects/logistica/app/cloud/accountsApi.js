import { authErrorText } from "../../domain/accounts/accounts.js";

// Chamadas do painel Contas (só administrador; o banco recusa os outros). Aprovar, recusar e trocar
// papel mexem direto no perfil; redefinir senha e tirar/devolver o acesso precisam da chave de serviço
// e vão pela função contas-admin.
const COLUMNS = "id,username,display_name,kind,status,role,created_at,decided_at,last_seen_at";
let channelSeq = 0;
const ORDER = { pendente: 0, recusado: 1, aprovado: 2 };
const nameOf = (p) => (p.display_name || p.username || "").toLowerCase();

// pendentes primeiro (o pedido mais antigo antes), depois sem acesso e aprovados, por nome
export const sortProfiles = (list) =>
  [...list].sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.status === "pendente" ? String(a.created_at).localeCompare(String(b.created_at)) : nameOf(a).localeCompare(nameOf(b))));

async function functionError(data, error) {
  if (data?.error) return data.error;
  try {
    const body = await error?.context?.json?.();
    if (body?.error) return body.error;
  } catch {
    /* corpo sem JSON */
  }
  return authErrorText(error);
}

export function createAccountsApi(client) {
  const admin = async (body) => {
    const { data, error } = await client.functions.invoke("contas-admin", { body });
    return error || data?.error ? { error: await functionError(data, error) } : { ok: true };
  };
  return {
    async list() {
      const { data, error } = await client.from("profiles").select(COLUMNS);
      if (error) throw new Error(authErrorText(error));
      return sortProfiles(data ?? []);
    },
    async decide(id, { status, role }) {
      const { error } = await client.from("profiles").update({ status, role }).eq("id", id);
      // as recusas do banco (gatilho de guarda) já vêm em português
      return error ? { error: /administrador|próprio acesso/i.test(error.message) ? error.message : authErrorText(error) } : { ok: true };
    },
    async pendingCount() {
      const { count, error } = await client.from("profiles").select("id", { count: "exact", head: true }).eq("status", "pendente");
      return error ? 0 : count ?? 0;
    },
    onChange(cb) {
      const channel = client
        .channel("contas-" + ++channelSeq) // um canal por assinatura: o Supabase devolve o mesmo canal para o mesmo nome
        .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => cb())
        .subscribe();
      return () => client.removeChannel(channel);
    },
    resetPassword: (userId, password) => admin({ action: "reset-password", userId, password }),
    setAccess: (userId, allow) => admin({ action: "set-access", userId, allow }),
  };
}
