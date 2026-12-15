import { useCallback, useState } from "react";
import { LogOut, UserRound, Users } from "lucide-react";
import { useDismiss } from "../common/useDismiss.js";
import { ROLE_TEXT, accountLabel } from "../../domain/accounts/accounts.js";
import MyAccountDialog from "../account/MyAccountDialog.jsx";
import AccountsPanel from "../account/AccountsPanel.jsx";

// Menu da conta na barra de cima (PC e celular): nome e papel, Minha conta, Contas (só administrador,
// com o número de pedidos esperando) e Sair. auth = useAuth() (signOut já envia o que falta);
// state = editState(...); accounts = createAccountsApi (painel); pending = pedidos esperando.
export default function AccountButton({ auth, state, accounts, pending = 0 }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(null); // "me" | "accounts"
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const name = accountLabel(auth.profile, auth.email);
  const admin = state === "admin";
  const show = (v) => {
    setOpen(false);
    setView(v);
  };
  return (
    <div className="log-pop-anchor" ref={ref}>
      <button
        className={"log-btn ghost log-account-btn" + (open ? " on" : "")}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={admin && pending ? `${name}: ${pending} pedido(s) de acesso` : name}
      >
        <UserRound size={16} />
        <span>{name}</span>
        {admin && pending > 0 && <em className="log-account-badge">{pending}</em>}
      </button>
      {open && (
        <div className="log-pop log-account-pop" role="menu" aria-label="Conta">
          <div className="log-account-who">
            <b>{name}</b>
            <small>{ROLE_TEXT[auth.profile?.role] || ""}</small>
          </div>
          <button className="log-btn ghost" role="menuitem" onClick={() => show("me")}>
            <UserRound size={15} /> Minha conta
          </button>
          {admin && (
            <button className="log-btn ghost" role="menuitem" onClick={() => show("accounts")}>
              <Users size={15} /> Contas
              {pending > 0 && <em className="log-account-badge">{pending}</em>}
            </button>
          )}
          <button className="log-btn ghost" role="menuitem" onClick={() => auth.signOut().then(close)}>
            <LogOut size={15} /> Sair
          </button>
        </div>
      )}
      <MyAccountDialog open={view === "me"} onClose={() => setView(null)} auth={auth} />
      {admin && accounts && <AccountsPanel open={view === "accounts"} onClose={() => setView(null)} api={accounts} meId={auth.session?.user?.id} />}
    </div>
  );
}
