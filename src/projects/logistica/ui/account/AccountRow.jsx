import { useState } from "react";
import { ROLE_TEXT, STATUS_TEXT, passwordProblem, timeAgo } from "../../domain/accounts/accounts.js";

// Uma conta no painel Contas. Pendente: aprovar como leitor/editor ou recusar. Com acesso: trocar o
// papel, redefinir a senha (conta de usuário) e tirar o acesso (pede confirmação na própria linha).
// Sem acesso: devolver. A própria conta do administrador não tem botões.
export default function AccountRow({ p, me, api, onChanged }) {
  const [mode, setModeRaw] = useState(null); // null | "remove" | "password"
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const setMode = (m) => {
    setModeRaw(m);
    setMsg(null);
  };
  const run = async (action, okText) => {
    setBusy(true);
    setMsg(null);
    const r = await action();
    setBusy(false);
    if (r.error) return setMsg({ tone: "err", text: r.error });
    setModeRaw(null);
    setPw("");
    if (okText) setMsg({ tone: "ok", text: okText });
    onChanged();
  };
  const name = p.display_name || p.username || "Conta de e-mail";
  const who = p.kind === "usuario" ? "@" + p.username : "conta de e-mail";
  const when = p.status === "pendente" ? "pediu " + timeAgo(p.created_at) : p.last_seen_at ? "entrou " + timeAgo(p.last_seen_at) : "";
  const savePw = (e) => {
    e.preventDefault();
    const problem = passwordProblem(pw);
    if (problem) return setMsg({ tone: "err", text: problem });
    run(() => api.resetPassword(p.id, pw), "Senha trocada. Passe a nova senha para a pessoa.");
  };
  return (
    <li className="log-acc-row">
      <div className="log-acc-id">
        <b>
          {name}
          {me && " (você)"}
        </b>
        <small>
          {who}
          {when && " · " + when}
          {p.status === "aprovado" && me && " · " + ROLE_TEXT[p.role]}
          {p.status === "recusado" && " · " + STATUS_TEXT.recusado}
        </small>
      </div>
      {!me && p.status === "pendente" && (
        <div className="log-acc-actions">
          <button className="log-btn ghost" disabled={busy} onClick={() => run(() => api.decide(p.id, { status: "aprovado", role: "leitor" }))}>
            Aprovar como Leitor
          </button>
          <button className="log-btn primary" disabled={busy} onClick={() => run(() => api.decide(p.id, { status: "aprovado", role: "editor" }))}>
            Aprovar como Editor
          </button>
          <button className="log-btn ghost is-danger" disabled={busy} onClick={() => run(() => api.decide(p.id, { status: "recusado", role: null }))}>
            Recusar
          </button>
        </div>
      )}
      {!me && p.status === "aprovado" && !mode && (
        <div className="log-acc-actions">
          <label className="log-acc-role">
            <span className="log-sr">Papel de {name}</span>
            <select value={p.role || "leitor"} disabled={busy} onChange={(e) => run(() => api.decide(p.id, { status: "aprovado", role: e.target.value }))}>
              {Object.entries(ROLE_TEXT).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          {p.kind === "usuario" && (
            <button className="log-btn ghost" disabled={busy} onClick={() => setMode("password")}>
              Redefinir senha
            </button>
          )}
          <button className="log-btn ghost is-danger" disabled={busy} onClick={() => setMode("remove")}>
            Tirar acesso
          </button>
        </div>
      )}
      {mode === "remove" && (
        <div className="log-acc-actions">
          <span className="log-entry-note">Tirar o acesso de {name}? A sessão aberta é encerrada.</span>
          <button className="log-btn ghost" disabled={busy} onClick={() => setMode(null)}>
            Cancelar
          </button>
          <button className="log-btn danger" disabled={busy} onClick={() => run(() => api.setAccess(p.id, false))}>
            Tirar acesso
          </button>
        </div>
      )}
      {mode === "password" && (
        <form className="log-acc-actions" onSubmit={savePw}>
          <label className="log-entry-field">
            <span>Nova senha para {name}</span>
            <input value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" autoFocus />
          </label>
          <button type="button" className="log-btn ghost" disabled={busy} onClick={() => setMode(null)}>
            Cancelar
          </button>
          <button type="submit" className="log-btn primary" disabled={busy}>
            Salvar senha
          </button>
        </form>
      )}
      {!me && p.status === "recusado" && (
        <div className="log-acc-actions">
          <button className="log-btn ghost" disabled={busy} onClick={() => run(() => api.setAccess(p.id, true))}>
            Devolver acesso
          </button>
        </div>
      )}
      {msg && (
        <p className={msg.tone === "err" ? "log-entry-msg is-err" : "log-entry-msg is-ok"} role={msg.tone === "err" ? "alert" : "status"}>
          {msg.text}
        </p>
      )}
    </li>
  );
}
