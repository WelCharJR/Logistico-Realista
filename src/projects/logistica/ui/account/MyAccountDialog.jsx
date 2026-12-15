import { useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { ROLE_TEXT, passwordProblem } from "../../domain/accounts/accounts.js";

// Minha conta: nome de exibição, usuário ou e-mail, papel e trocar a própria senha (conta de usuário).
export default function MyAccountDialog({ open, onClose, auth }) {
  const p = auth.profile || {};
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setName(p.display_name || "");
    setPw("");
    setPw2("");
    setMsg(null);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (e, check, action, okText) => {
    e.preventDefault();
    const problem = check();
    if (problem) return setMsg({ tone: "err", text: problem });
    setBusy(true);
    const r = await action();
    setBusy(false);
    setMsg(r.ok ? { tone: "ok", text: okText } : { tone: "err", text: r.error });
    if (r.ok) setPw(""), setPw2("");
  };
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="log-dialog-backdrop" />
        <Dialog.Popup className="log-dialog log-acc-dialog">
          <header className="log-acc-head">
            <Dialog.Title className="log-dialog-title">Minha conta</Dialog.Title>
            <Dialog.Close className="log-icon-btn" aria-label="Fechar">
              <X size={16} />
            </Dialog.Close>
          </header>
          <dl className="log-acc-facts">
            <dt>{p.kind === "usuario" ? "Usuário" : "E-mail"}</dt>
            <dd>{p.kind === "usuario" ? p.username : auth.email}</dd>
            <dt>Papel</dt>
            <dd>{ROLE_TEXT[p.role] || "—"}</dd>
          </dl>
          <form className="log-entry-form" onSubmit={(e) => act(e, () => (name.trim() ? null : "Diga seu nome."), () => auth.updateDisplayName(name), "Nome salvo.")}>
            <label className="log-entry-field">
              <span>Nome (como aparece para os outros)</span>
              <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </label>
            <button className="log-btn ghost" type="submit" disabled={busy}>
              Salvar nome
            </button>
          </form>
          {p.kind === "usuario" && (
            <form className="log-entry-form" onSubmit={(e) => act(e, () => passwordProblem(pw, pw2), () => auth.changePassword(pw), "Senha trocada.")}>
              <label className="log-entry-field">
                <span>Nova senha (8 ou mais caracteres)</span>
                <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
              </label>
              <label className="log-entry-field">
                <span>Repetir nova senha</span>
                <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
              </label>
              <button className="log-btn ghost" type="submit" disabled={busy || !pw}>
                Trocar senha
              </button>
            </form>
          )}
          {msg && (
            <p className={msg.tone === "err" ? "log-entry-msg is-err" : "log-entry-msg is-ok"} role={msg.tone === "err" ? "alert" : "status"}>
              {msg.text}
            </p>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
