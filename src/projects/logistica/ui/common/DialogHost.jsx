import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useEffect, useRef, useState } from "react";
import { cancelAnswer, dialogs } from "./dialogs.js";

// Janela das perguntas do app (askConfirm/askText/askChoice): foco preso dentro, Esc cancela, leitor de tela
// anuncia como alerta. Uma montada no app inteiro.
export default function DialogHost() {
  const [q, setQ] = useState(dialogs.current());
  const last = useRef(q); // mantém o texto enquanto a janela sai
  const [text, setText] = useState("");
  const inputRef = useRef(null);
  useEffect(
    () =>
      dialogs.subscribe((next) => {
        setQ(next);
        if (next) setText(next.value ?? "");
      }),
    [],
  );
  if (q) last.current = q;
  const shown = q || last.current;
  const cancel = () => dialogs.answer(cancelAnswer(shown));
  const ok = (e) => {
    e?.preventDefault();
    if (shown.kind === "choice") return; // só os botões de opção respondem
    dialogs.answer(shown.kind === "text" ? text : true);
  };
  return (
    <AlertDialog.Root open={Boolean(q)} onOpenChange={(open) => !open && q && cancel()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="log-dialog-backdrop" />
        <AlertDialog.Popup className="log-dialog" initialFocus={shown?.kind === "text" ? inputRef : undefined}>
          {shown && (
            <form onSubmit={ok}>
              <AlertDialog.Title className="log-dialog-title">{shown.title}</AlertDialog.Title>
              {shown.body && <AlertDialog.Description className="log-dialog-body">{shown.body}</AlertDialog.Description>}
              {shown.kind === "text" && (
                <label className="log-dialog-field">
                  {shown.label && <span>{shown.label}</span>}
                  <input ref={inputRef} value={text} placeholder={shown.placeholder} onChange={(e) => setText(e.target.value)} />
                </label>
              )}
              <div className="log-dialog-actions">
                {shown.kind === "choice" ? (
                  shown.options.map((o) => (
                    <button key={o.value} type="button" className={"log-btn " + (o.tone || "ghost")} onClick={() => dialogs.answer(o.value)}>
                      {o.label}
                    </button>
                  ))
                ) : (
                  <>
                    <button type="button" className="log-btn ghost" onClick={cancel}>
                      Cancelar
                    </button>
                    <button type="submit" className={"log-btn " + (shown.danger ? "danger" : "primary")}>
                      {shown.confirm}
                    </button>
                  </>
                )}
              </div>
            </form>
          )}
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
