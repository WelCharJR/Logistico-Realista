// Perfil da conta guardado no aparelho (para abrir e editar sem rede com a última resposta do banco).
const KEY = "logistico:perfil:";
const FIELDS = ["status", "role", "username", "display_name", "kind"];

export function createProfileCache(storage = globalThis.localStorage) {
  return {
    read(userId) {
      try {
        const raw = storage?.getItem(KEY + userId);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    write(userId, profile) {
      try {
        storage?.setItem(KEY + userId, JSON.stringify(Object.fromEntries(FIELDS.map((f) => [f, profile?.[f] ?? null]))));
      } catch {
        /* sem armazenamento */
      }
    },
    clear(userId) {
      try {
        storage?.removeItem(KEY + userId);
      } catch {
        /* sem armazenamento */
      }
    },
  };
}
