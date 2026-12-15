// Sessão que o Supabase guardou no navegador (chave sb-<projeto>-auth-token). Sem rede e com o login
// vencido (1 h), o getSession do Supabase devolve null mesmo com ela guardada; o app usa esta cópia
// só para saber quem é (e o perfil guardado decide o acesso). Ao voltar a rede, o Supabase renova.
export function storedSession(storage = globalThis.localStorage) {
  try {
    for (let i = 0; i < (storage?.length ?? 0); i++) {
      const key = storage.key(i);
      if (!/^sb-.+-auth-token$/.test(key)) continue;
      const user = JSON.parse(storage.getItem(key))?.user;
      if (user?.id) return { user: { id: user.id, email: user.email }, offline: true };
    }
  } catch {
    /* guardado quebrado ou sem armazenamento */
  }
  return null;
}
