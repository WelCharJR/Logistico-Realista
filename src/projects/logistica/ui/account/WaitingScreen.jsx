import { useState } from "react";
import { Boxes, Clock, ShieldX } from "lucide-react";

const TEXT = {
  checking: { title: "Conferindo seu acesso…", body: "Só um instante." },
  pending: { title: "Pedido enviado", body: "Assim que um administrador aprovar, o Hangar abre aqui sozinho." },
  rejected: { title: "Acesso não liberado", body: "Seu acesso não foi liberado. Fale com o responsável." },
};

// Entrou, mas a conta ainda não foi aprovada (ou foi recusada): nada da fábrica aparece.
export default function WaitingScreen({ auth, state }) {
  const [busy, setBusy] = useState(false);
  const t = TEXT[state] || TEXT.checking;
  const Icon = state === "rejected" ? ShieldX : Clock;
  const recheck = async () => {
    setBusy(true);
    await auth.refreshProfile();
    setBusy(false);
  };
  return (
    <main className="log-entry">
      <section className="log-entry-card is-wait" aria-labelledby="log-wait-title">
        <header className="log-entry-brand">
          <span className="log-logo" aria-hidden="true">
            <Boxes size={20} strokeWidth={2.4} />
          </span>
          <h1>Hangar Digital</h1>
        </header>
        {state !== "checking" && <Icon className="log-entry-icon" size={36} aria-hidden="true" />}
        <h2 id="log-wait-title">{t.title}</h2>
        <p className="log-entry-note">{t.body}</p>
        {state === "pending" && (
          <button className="log-btn ghost" onClick={recheck} disabled={busy}>
            {busy ? "Conferindo…" : "Conferir de novo"}
          </button>
        )}
        {state !== "checking" && (
          <button type="button" className="log-entry-link" onClick={() => auth.signOut()}>
            Sair
          </button>
        )}
      </section>
    </main>
  );
}
