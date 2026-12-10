import { Pencil } from "lucide-react";

// Editar no topo do celular: um lápis (quase só editor usa; o Ver | Editar ocupava a busca).
// Ligado fica azul e a tela ganha a borda e o selo "Modo editar".
export default function EditToggle({ viewOnly, onToggle }) {
  return (
    <button className={"log-m-icon log-m-edit" + (viewOnly ? "" : " on")} aria-pressed={!viewOnly} aria-label={viewOnly ? "Editar" : "Sair do modo editar"} onClick={onToggle}>
      <Pencil size={18} />
    </button>
  );
}
