// Perguntas do app (no lugar do confirm/prompt do navegador): cada pergunta é uma promessa que a
// janela (DialogHost) responde. Uma por vez; as outras esperam na fila.
export function createDialogStore() {
  const queue = [];
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn(queue[0]?.q || null));
  return {
    ask(q) {
      return new Promise((resolve) => {
        queue.push({ q, resolve });
        if (queue.length === 1) emit();
      });
    },
    answer(value) {
      const head = queue.shift();
      head?.resolve(value);
      emit();
    },
    current: () => queue[0]?.q || null,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export const dialogs = createDialogStore();

// resposta de quem desiste (Esc, Cancelar): confirmar = false; texto e opções = null
export const cancelAnswer = (q) => (q?.kind === "confirm" ? false : null);

// confirmar: { title, body?, confirm = "Confirmar", danger } → true | false
export const askConfirm = (q) => dialogs.ask({ kind: "confirm", confirm: "Confirmar", ...q });
// texto: { title, label, value = "", placeholder?, confirm = "OK" } → texto (pode ser "") | null (cancelou)
export const askText = (q) => dialogs.ask({ kind: "text", confirm: "OK", value: "", ...q });
// vários textos: { title, body?, fields: [{ key, label }], placeholder?, suggestions?, confirm = "OK" } → { [key]: texto } | null
export const askFields = (q) => dialogs.ask({ kind: "fields", confirm: "OK", ...q });
// O primeiro campo preenche os que a pessoa ainda não mexeu (touched: os mexidos, já com key).
export function fillFields(values, fields, key, text, touched) {
  const next = { ...values, [key]: text };
  if (key === fields[0].key) for (const f of fields) if (!touched.has(f.key)) next[f.key] = text;
  return next;
}
// opções: { title, body?, options: [{ value, label, tone: "primary" | "ghost" | "danger" }] } → value | null
export const choiceOn = (store, q) => store.ask({ kind: "choice", ...q });
export const askChoice = (q) => choiceOn(dialogs, q);
