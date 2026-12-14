import { syncLabel } from "../../domain/cloud/syncLabel.js";

// Estado da nuvem na barra de cima do PC, sempre visível (no lugar do "Salvo · hora" do navegador):
// ponto colorido; o texto só quando pede atenção ("Offline · N guardadas", "Enviando…", "Conflito…").
// Online fica só o ponto verde (a frase vai no title).
// sync: { status, pending, conflict } (useCloudFactory).
export default function CloudStatus({ sync }) {
  const label = syncLabel(sync ?? {});
  if (!label) return null;
  return (
    <div className={"log-site log-cloud-status is-" + label.tone} title={label.text} role="status">
      <span className={"log-sync-dot is-" + label.tone} aria-hidden="true" />
      {label.tone !== "ok" && <small>{label.bar}</small>}
    </div>
  );
}
