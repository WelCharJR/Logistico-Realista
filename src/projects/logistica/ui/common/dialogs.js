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

// confirmar: { title, body?, confirm = "Confirmar", danger } → true | false
export const askConfirm = (q) => dialogs.ask({ kind: "confirm", confirm: "Confirmar", ...q });
// texto: { title, label, value = "", placeholder?, confirm = "OK" } → texto (pode ser "") | null (cancelou)
export const askText = (q) => dialogs.ask({ kind: "text", confirm: "OK", value: "", ...q });
