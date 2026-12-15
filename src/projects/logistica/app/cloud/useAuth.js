import { useCallback, useEffect, useRef, useState } from "react";
import { authErrorText, internalEmail, normalizeUsername } from "../../domain/accounts/accounts.js";
import { createProfileCache } from "./profileCache.js";
import { createPullTimer } from "./pullTimer.js";
import { storedSession } from "./storedSession.js";

const COLUMNS = "id,status,role,username,display_name,kind";
const cache = createProfileCache();

// Login da nuvem. Jeito principal: usuário + senha (o Supabase Auth recebe um e-mail interno que
// ninguém vê); contas antigas de e-mail continuam no link mágico (sem criar conta por ali).
// profile: o próprio perfil (situação e papel, ver editState). undefined enquanto não há resposta nem
// cópia guardada; sem rede vale a cópia guardada. Relido ao voltar para a tela, a cada 5 min e na hora
// em que um administrador muda o perfil (Realtime).
export function useAuth(client) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(!client); // já se sabe se há sessão salva
  const [profile, setProfile] = useState(undefined);
  const uid = session?.user?.id ?? null;
  const email = session?.user?.email?.toLowerCase() ?? null;
  const seenRef = useRef(null); // último acesso já gravado para esta conta nesta abertura do app

  useEffect(() => {
    if (!client) return;
    let alive = true;
    client.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session ?? storedSession()); // sem rede e login vencido: a sessão guardada
      setReady(true);
    });
    // o primeiro aviso (INITIAL_SESSION) vazio não apaga a sessão guardada que o getSession achou
    const { data } = client.auth.onAuthStateChange((event, s) => (s || event !== "INITIAL_SESSION") && setSession(s ?? null));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  const refreshProfile = useCallback(async () => {
    if (!client || !uid) return;
    const { data, error } = await client.from("profiles").select(COLUMNS).eq("id", uid).maybeSingle();
    if (error) return; // sem rede: fica o que está
    setProfile(data ?? null);
    if (data) cache.write(uid, data);
    else cache.clear(uid);
    if (data && seenRef.current !== uid) {
      seenRef.current = uid;
      client.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", uid).then(() => {});
    }
  }, [client, uid]);

  useEffect(() => {
    if (!client || !uid) return void setProfile(undefined);
    setProfile(cache.read(uid) ?? undefined);
    refreshProfile();
    const timer = createPullTimer({ pull: refreshProfile });
    const channel = client
      .channel("perfil-" + uid)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: "id=eq." + uid }, () => refreshProfile())
      .subscribe();
    return () => {
      timer.dispose();
      client.removeChannel(channel);
    };
  }, [client, uid, refreshProfile]);

  const done = (error) => (error ? { error: authErrorText(error) } : { ok: true });

  return {
    ready,
    session,
    email,
    profile,
    refreshProfile,
    async signUp({ username, displayName, password }) {
      const name = normalizeUsername(username);
      const { error } = await client.auth.signUp({
        email: internalEmail(name),
        password,
        options: { data: { username: name, display_name: String(displayName ?? "").trim() } },
      });
      return done(error);
    },
    async signIn({ username, password }) {
      const { error } = await client.auth.signInWithPassword({ email: internalEmail(username), password });
      return done(error);
    },
    async sendOldLink(address) {
      const { error } = await client.auth.signInWithOtp({
        email: address.trim().toLowerCase(),
        options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname },
      });
      if (!error) return { ok: true };
      const unknown = /signups not allowed|not found|user not/i.test(error.message);
      return { error: unknown ? "Não há conta antiga com este e-mail. Crie uma conta com usuário e senha." : authErrorText(error) };
    },
    async updateDisplayName(name) {
      const { error } = await client.from("profiles").update({ display_name: String(name).trim().slice(0, 40) || null }).eq("id", uid);
      if (!error) await refreshProfile();
      return done(error);
    },
    async changePassword(password) {
      const { error } = await client.auth.updateUser({ password });
      return done(error);
    },
    signOut() {
      if (uid) cache.clear(uid);
      return client.auth.signOut();
    },
  };
}
