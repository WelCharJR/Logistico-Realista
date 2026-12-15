import { useCallback, useEffect, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import AccountRow from "./AccountRow.jsx";

const SECTIONS = [
  ["pendente", "Pedidos de acesso", "Nenhum pedido esperando."],
  ["aprovado", "Com acesso", null],
  ["recusado", "Sem acesso", null],
];

// Painel Contas (só administrador): pedidos de acesso primeiro, depois quem tem e quem não tem acesso.
// Relê ao abrir e quando algum perfil muda (Realtime). api = createAccountsApi; meId = a própria conta.
export default function AccountsPanel({ open, onClose, api, meId }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(
    () =>
      api.list().then(
        (l) => (setList(l), setError(null)),
        (e) => setError(e.message),
      ),
    [api],
  );
  useEffect(() => {
    if (!open) return;
    load();
    return api.onChange(load);
  }, [open, api, load]);
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="log-dialog-backdrop" />
        <Dialog.Popup className="log-dialog log-acc-dialog is-wide">
          <header className="log-acc-head">
            <Dialog.Title className="log-dialog-title">Contas</Dialog.Title>
            <Dialog.Close className="log-icon-btn" aria-label="Fechar">
              <X size={16} />
            </Dialog.Close>
          </header>
          {error && <p className="log-entry-msg is-err">{error}</p>}
          {!list && !error && <p className="log-entry-note">Carregando…</p>}
          {list && (
            <div className="log-acc-scroll">
              {SECTIONS.map(([status, title, empty]) => {
                const rows = list.filter((p) => p.status === status);
                if (!rows.length && !empty) return null;
                return (
                  <section key={status} className="log-acc-section" aria-label={title}>
                    <h3>
                      {title} {rows.length > 0 && <small>{rows.length}</small>}
                    </h3>
                    {rows.length === 0 && <p className="log-entry-note">{empty}</p>}
                    <ul>
                      {rows.map((p) => (
                        <AccountRow key={p.id} p={p} me={p.id === meId} api={api} onChanged={load} />
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
