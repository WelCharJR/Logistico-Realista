import { RefreshCw } from "lucide-react";

// Aviso de versão nova do app (PC e celular). Só recarrega quando a pessoa toca: as mudanças
// guardadas no aparelho sobrevivem à recarga.
export default function UpdateBanner({ onUpdate }) {
  return (
    <div className="log-update" role="status">
      <span>Nova versão disponível</span>
      <button type="button" onClick={onUpdate}>
        <RefreshCw size={14} aria-hidden="true" /> Atualizar
      </button>
    </div>
  );
}
