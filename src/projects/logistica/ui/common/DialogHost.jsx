import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useEffect, useRef, useState } from "react";
import { cancelAnswer, dialogs, fillFields } from "./dialogs.js";

// Janela das perguntas do app (askConfirm/askText/askFields/askChoice): foco preso dentro, Esc cancela, leitor de tela
// anuncia como alerta. Uma montada no app inteiro.
export default function DialogHost() {
  const [q, setQ] = useState(dialogs.current());
  const last = useRef(q); // mantém o texto enquanto a janela sai
  const [text, setText] = useState("");
  const [values, setValues] = useState({}); // pergunta com vários campos
  const touched = useRef(new Set());
  const inputRef = useRef(null);
  useEffect(
    () =>
      dialogs.subscribe((next) => {
        setQ(next);
        if (next) setText(next.value ?? "");
        setValues({});
        touched.current = new Set();
      }),
    [],
  );
  if (q) last.current = q;
  const shown = q || last.current;
  const cancel = () => dialogs.answer(cancelAnswer(shown));
  const ok = (e) => {
    e?.preventDefault();
    if (shown.kind === "choice") return; // só os botões de opção respondem
    dialogs.answer(shown.kind === "text" ? text : shown.kind === "fields" ? values : true);
  };
  return (
    <AlertDialog.Root open={Boolean(q)} onOpenChange={(open) => !open && q && cancel()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="log-dialog-backdrop" />
        <AlertDialog.Popup className="log-dialog" initialFocus={shown?.kind === "text" || shown?.kind === "fields" ? inputRef : undefined}>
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
              {shown.kind === "fields" && (
                <div className="log-dialog-fields">
                  {shown.fields.map((f, i) => (
                    <label key={f.key} className="log-dialog-field">
                      <span>{f.label}</span>
                      <input
                        ref={i ? undefined : inputRef}
                        value={values[f.key] ?? ""}
                        placeholder={shown.placeholder}
                        maxLength={120}
                        list={shown.suggestions?.length ? "log-dialog-names" : undefined}
                        onChange={(e) => {
                          touched.current.add(f.key);
                          setValues((v) => fillFields(v, shown.fields, f.key, e.target.value, touched.current));
                        }}
                      />
                    </label>
                  ))}
                  <datalist id="log-dialog-names">
                    {(shown.suggestions || []).map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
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
