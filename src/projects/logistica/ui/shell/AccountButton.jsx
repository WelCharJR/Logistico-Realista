import { useCallback, useState } from "react";
import { LogIn, LogOut, UserRound } from "lucide-react";
import { useDismiss } from "../common/useDismiss.js";

const STATE_TEXT = {
  editor: "Pode editar a fábrica.",
  "not-editor": "Seu e-mail não tem permissão para editar.",
  checking: "Conferindo permissão…",
};

// Entrar (link mágico no e-mail) e sair. auth = useAuth(); state = editState(...).
export default function AccountButton({ auth, state }) {
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [msg, setMsg] = useState(null); // { tone, text }
  const [busy, setBusy] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const signedIn = Boolean(auth.session);
  const send = async (e) => {
    e.preventDefault();
    if (!address.trim() || busy) return;
    setBusy(true);
    const r = await auth.signIn(address);
    setBusy(false);
    setMsg(r.ok ? { tone: "ok", text: "Enviamos um link para seu e-mail. Abra-o neste computador para entrar." } : { tone: "err", text: r.error });
  };
  return (
    <div className="log-pop-anchor" ref={ref}>
      <button
        className={"log-btn ghost log-account-btn" + (open ? " on" : "")}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={signedIn ? auth.email : "Entrar para editar"}
      >
        {signedIn ? <UserRound size={16} /> : <LogIn size={16} />}
        <span>{signedIn ? auth.email.split("@")[0] : "Entrar"}</span>
      </button>
      {open && (
        <div className="log-pop log-account-pop" role="dialog" aria-label="Conta">
          {signedIn ? (
            <>
              <b>{auth.email}</b>
              <p className={state === "not-editor" ? "log-account-warn" : undefined}>{STATE_TEXT[state] || ""}</p>
              <button className="log-btn ghost" onClick={() => auth.signOut().then(close)}>
                <LogOut size={15} /> Sair
              </button>
            </>
          ) : (
            <form onSubmit={send}>
              <b>Entrar para editar</b>
              <p>Sem entrar, a fábrica fica só para ver. Enviamos um link de acesso para o seu e-mail (sem senha).</p>
              <input type="email" required autoFocus placeholder="seu@email.com" value={address} onChange={(e) => setAddress(e.target.value)} aria-label="E-mail" />
              <button className="log-btn primary" type="submit" disabled={busy}>
                {busy ? "Enviando…" : "Enviar link"}
              </button>
              {msg && <p className={msg.tone === "err" ? "log-account-warn" : "log-account-ok"}>{msg.text}</p>}
            </form>
          )}
        </div>
      )}
    </div>
  );
}
