// Ver | Editar no topo do celular: o mesmo "modo visualização" do PC, com rótulo à vista.
export default function ModeSwitch({ viewOnly, onChange }) {
  return (
    <div className="log-mode-switch" role="group" aria-label="Modo">
      <button aria-pressed={viewOnly} onClick={() => !viewOnly && onChange()}>Ver</button>
      <button aria-pressed={!viewOnly} onClick={() => viewOnly && onChange()}>Editar</button>
    </div>
  );
}
