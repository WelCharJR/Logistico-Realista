import { Cloud, CloudOff, RefreshCw } from "lucide-react";

const TEXT = {
  synced: { icon: Cloud, label: "Salvo na nuvem" },
  saving: { icon: RefreshCw, label: "Salvando…" },
  offline: { icon: CloudOff, label: "Sem conexão — salvo neste computador" },
};

// Estado da nuvem na barra de cima (no lugar do "Salvo · hora" do navegador).
export default function CloudStatus({ status }) {
  const t = TEXT[status] || TEXT.saving;
  const Icon = t.icon;
  return (
    <div className={"log-site log-cloud-status is-" + (status || "saving")} title={t.label} role="status">
      <Icon size={14} aria-hidden="true" /> <small>{t.label}</small>
    </div>
  );
}
