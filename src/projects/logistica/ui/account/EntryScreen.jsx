import { useState } from "react";
import { Boxes, Eye, EyeOff } from "lucide-react";
import { passwordProblem, usernameProblem } from "../../domain/accounts/accounts.js";

// Tela de entrada (nuvem ligada e ninguém entrou): entrar com usuário e senha, criar conta (fica
// esperando a aprovação de um administrador) ou, para as contas antigas de e-mail, receber o link.
export default function EntryScreen({ auth }) {
  const [mode, setMode] = useState("enter"); // "enter" | "create" | "link"
  const [msg, setMsg] = useState(null); // { tone, text }
  const [busy, setBusy] = useState(false);
  const go = (m) => {
    setMode(m);
    setMsg(null);
  };
  const run = async (e, check, action, okText) => {
    e.preventDefault();
    if (busy) return;
    const problem = check();
    if (problem) return setMsg({ tone: "err", text: problem });
    setBusy(true);
    const r = await action();
    setBusy(false);
    setMsg(r.ok ? (okText ? { tone: "ok", text: okText } : null) : { tone: "err", text: r.error });
  };
  return (
    <main className="log-entry">
      <section className="log-entry-card" aria-labelledby="log-entry-title">
        <header className="log-entry-brand">
          <span className="log-logo" aria-hidden="true">
            <Boxes size={20} strokeWidth={2.4} />
          </span>
          <h1 id="log-entry-title">Hangar Digital</h1>
        </header>
        {mode === "enter" && <EnterForm auth={auth} busy={busy} run={run} />}
        {mode === "create" && <CreateForm auth={auth} busy={busy} run={run} />}
        {mode === "link" && <LinkForm auth={auth} busy={busy} run={run} />}
        {msg && (
          <p className={msg.tone === "err" ? "log-entry-msg is-err" : "log-entry-msg is-ok"} role={msg.tone === "err" ? "alert" : "status"}>
            {msg.text}
          </p>
        )}
        <footer className="log-entry-alt">
          {mode !== "enter" && (
            <button type="button" className="log-entry-link" onClick={() => go("enter")}>
              Já tenho conta: entrar
            </button>
          )}
          {mode === "enter" && (
            <>
              <button type="button" className="log-entry-link" onClick={() => go("create")}>
                Não tem conta? <b>Criar conta</b>
              </button>
              <button type="button" className="log-entry-link is-quiet" onClick={() => go("link")}>
                Conta antiga? Entrar com link no e-mail
              </button>
            </>
          )}
        </footer>
      </section>
    </main>
  );
}

function Password({ label, value, onChange, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <label className="log-entry-field">
      <span>{label}</span>
      <span className="log-entry-pw">
        <input type={show ? "text" : "password"} required autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="log-icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? "Esconder senha" : "Mostrar senha"} aria-pressed={show}>
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </span>
    </label>
  );
}

function Field({ label, value, onChange, ...rest }) {
  return (
    <label className="log-entry-field">
      <span>{label}</span>
      <input required value={value} onChange={(e) => onChange(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} {...rest} />
    </label>
  );
}

function EnterForm({ auth, busy, run }) {
  const [user, setUser] = useState("");
  const [pw, setPw] = useState("");
  return (
    <form className="log-entry-form" onSubmit={(e) => run(e, () => null, () => auth.signIn({ username: user, password: pw }))}>
      <Field label="Usuário" value={user} onChange={setUser} autoComplete="username" autoFocus />
      <Password label="Senha" value={pw} onChange={setPw} autoComplete="current-password" />
      <button className="log-btn primary" type="submit" disabled={busy}>
        {busy ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}

function CreateForm({ auth, busy, run }) {
  const [name, setName] = useState("");
  const [user, setUser] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const check = () => (name.trim() ? usernameProblem(user) || passwordProblem(pw, pw2) : "Diga seu nome.");
  return (
    <form className="log-entry-form" onSubmit={(e) => run(e, check, () => auth.signUp({ username: user, displayName: name, password: pw }))}>
      <p className="log-entry-note">Sem e-mail. Um administrador aprova o seu acesso.</p>
      <Field label="Nome (como aparece para os outros)" value={name} onChange={setName} autoComplete="name" autoCapitalize="words" maxLength={40} autoFocus />
      <Field label="Usuário" value={user} onChange={setUser} autoComplete="username" maxLength={20} />
      <Password label="Senha (8 ou mais caracteres)" value={pw} onChange={setPw} autoComplete="new-password" />
      <Password label="Repetir senha" value={pw2} onChange={setPw2} autoComplete="new-password" />
      <button className="log-btn primary" type="submit" disabled={busy}>
        {busy ? "Enviando…" : "Pedir acesso"}
      </button>
    </form>
  );
}

function LinkForm({ auth, busy, run }) {
  const [address, setAddress] = useState("");
  return (
    <form
      className="log-entry-form"
      onSubmit={(e) => run(e, () => null, () => auth.sendOldLink(address), "Enviamos um link para seu e-mail. Abra-o neste aparelho para entrar.")}
    >
      <p className="log-entry-note">Para quem já entrava pelo e-mail antes das contas com usuário.</p>
      <Field label="E-mail" type="email" value={address} onChange={setAddress} autoComplete="email" autoFocus />
      <button className="log-btn primary" type="submit" disabled={busy}>
        {busy ? "Enviando…" : "Enviar link"}
      </button>
    </form>
  );
}
