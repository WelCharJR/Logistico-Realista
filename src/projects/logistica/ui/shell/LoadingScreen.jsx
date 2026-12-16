import { Boxes } from "lucide-react";

// Tela de carregamento da abertura: marca, uma frase e a barra do que já chegou (texturas, céu,
// árvores, modelos). leaving: some com um esmaecer curto, sem prender a pessoa.
export default function LoadingScreen({ progress = 0, leaving = false, where = "a fábrica" }) {
  const pct = Math.round(progress * 100);
  return (
    <div className={"log-boot" + (leaving ? " is-leaving" : "")} role="status" aria-live="polite" aria-busy={!leaving}>
      <div className="log-boot-card">
        <span className="log-logo" aria-hidden="true">
          <Boxes size={20} strokeWidth={2.4} />
        </span>
        <strong>Hangar Digital</strong>
        <span className="log-boot-text">Carregando {where}…</span>
        <span className="log-boot-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Carregamento">
          <span style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
        </span>
      </div>
    </div>
  );
}
