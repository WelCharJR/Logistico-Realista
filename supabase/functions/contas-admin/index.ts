// Ações de administrador que precisam da chave de serviço (que só existe aqui no servidor):
// redefinir a senha de uma conta de usuário e tirar/devolver o acesso (perfil + banimento no Auth,
// para a sessão aberta da pessoa parar de valer). Quem chama precisa ser administrador aprovado e não
// pode agir sobre a própria conta.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const FOREVER = "876000h"; // ~100 anos

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply(405, { error: "Método não aceito." });
  const url = Deno.env.get("SUPABASE_URL")!;
  const auth = req.headers.get("Authorization") ?? "";
  const asCaller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: who } = await asCaller.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  const me = who?.user?.id;
  if (!me) return reply(401, { error: "Entre de novo." });
  const { data: mine } = await asCaller.from("profiles").select("status,role").eq("id", me).maybeSingle();
  if (mine?.status !== "aprovado" || mine?.role !== "admin") return reply(403, { error: "Só administradores." });

  let body: { action?: string; userId?: string; password?: string; allow?: boolean };
  try {
    body = await req.json();
  } catch {
    return reply(400, { error: "Pedido inválido." });
  }
  const { action, userId } = body;
  if (!userId || typeof userId !== "string") return reply(400, { error: "Conta não informada." });
  if (userId === me) return reply(400, { error: "Você não pode mudar a própria conta por aqui." });

  const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: target } = await service.from("profiles").select("kind,status,role").eq("id", userId).maybeSingle();
  if (!target) return reply(404, { error: "Conta não encontrada." });

  if (action === "reset-password") {
    if (target.kind !== "usuario") return reply(400, { error: "Só contas de usuário têm senha." });
    if (typeof body.password !== "string" || body.password.length < 8) return reply(400, { error: "A senha precisa de pelo menos 8 caracteres." });
    const { error } = await service.auth.admin.updateUserById(userId, { password: body.password });
    return error ? reply(500, { error: "Não deu para trocar a senha." }) : reply(200, { ok: true });
  }
  if (action === "set-access") {
    const allow = body.allow === true;
    if (!allow && target.status === "aprovado" && target.role === "admin") {
      const { count } = await service.from("profiles").select("id", { count: "exact", head: true }).eq("status", "aprovado").eq("role", "admin");
      if ((count ?? 0) <= 1) return reply(400, { error: "Precisa ficar pelo menos um administrador." });
    }
    const { error: banError } = await service.auth.admin.updateUserById(userId, { ban_duration: allow ? "none" : FOREVER });
    if (banError) return reply(500, { error: "Não deu para mudar o acesso." });
    const next = allow ? { status: "aprovado", role: target.role ?? "leitor" } : { status: "recusado" };
    const { error } = await service.from("profiles").update({ ...next, decided_at: new Date().toISOString(), decided_by: me }).eq("id", userId);
    return error ? reply(500, { error: "Não deu para mudar o acesso." }) : reply(200, { ok: true });
  }
  return reply(400, { error: "Ação desconhecida." });
});
