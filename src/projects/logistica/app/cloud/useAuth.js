import { useEffect, useState } from "react";

const EDITOR_CACHE = "logistico:editor:"; // + e-mail: "1" ou "0" (para continuar editando sem rede)

const cached = (email) => {
  try {
    const v = localStorage.getItem(EDITOR_CACHE + email);
    return v == null ? null : v === "1";
  } catch {
    return null;
  }
};
const remember = (email, ok) => {
  try {
    localStorage.setItem(EDITOR_CACHE + email, ok ? "1" : "0");
  } catch {
    /* sem armazenamento */
  }
};

// Login por link mágico (sem senha). Só entra quem o Wel convidou (shouldCreateUser: false).
// isEditor: o e-mail está na lista de editores (a política só deixa ler a própria linha);
// null enquanto confere; sem rede, usa a última resposta guardada no navegador.
export function useAuth(client) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(!client); // já se sabe se há sessão salva
  const [isEditor, setIsEditor] = useState(null);
  const email = session?.user?.email?.toLowerCase() ?? null;

  useEffect(() => {
    if (!client) return;
    let alive = true;
    client.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session ?? null);
      setReady(true);
    });
    const { data } = client.auth.onAuthStateChange((_event, s) => setSession(s ?? null));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  useEffect(() => {
    if (!client || !email) return void setIsEditor(null);
    let alive = true;
    setIsEditor(cached(email));
    client
      .from("editors")
      .select("email")
      .limit(1)
      .then(({ data, error }) => {
        if (!alive || error) return; // sem rede: fica a resposta guardada
        const ok = data.length > 0;
        remember(email, ok);
        setIsEditor(ok);
      });
    return () => {
      alive = false;
    };
  }, [client, email]);

  return {
    ready,
    session,
    email,
    isEditor,
    async signIn(address) {
      const { error } = await client.auth.signInWithOtp({
        email: address.trim().toLowerCase(),
        options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname },
      });
      if (!error) return { ok: true };
      const notInvited = /signups not allowed|not found|user not/i.test(error.message);
      return { error: notInvited ? "Este e-mail não foi convidado. Peça um convite ao responsável." : "Não foi possível enviar o link. Tente de novo." };
    },
    signOut: () => client.auth.signOut(),
  };
}
