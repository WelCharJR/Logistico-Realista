import SearchBox from "../shell/SearchBox.jsx";
import EditToggle from "./EditToggle.jsx";
import ReplenishButton from "../replenish/ReplenishButton.jsx";

// Topo do celular: a busca larga e, à direita, Reposição e o lápis de editar. Ao tocar na busca
// os botões recolhem e ela ocupa a linha toda (CSS :focus-within).
// search: o que useMaterialSearch devolve; onToggle: troca o modo (quem chama cuida do login).
export default function MobileTop({ search, viewOnly, onToggle }) {
  return (
    <header className="log-m-top">
      <SearchBox
        query={search.query}
        onQuery={search.changeQuery}
        searchResults={search.searchResults}
        searchGroups={search.searchGroups}
        onPickResult={search.pickResult}
        toolResults={search.toolResults}
        onPickTool={search.pickTool}
        pescadorResults={search.pescadorResults}
        onPickPescador={search.pickPescador}
        roomResults={search.roomResults}
        onPickRoom={search.pickRoom}
        recent={search.searchMemory.recent}
        favs={search.searchMemory.favs}
        onToggleFav={search.toggleFav}
        placeholder="Material, ferramenta, sala…"
      />
      <div className="log-m-top-actions">
        <ReplenishButton compact />
        <EditToggle viewOnly={viewOnly} onToggle={onToggle} />
      </div>
      {!viewOnly && (
        <span className="log-m-editing" role="status">
          Modo editar
        </span>
      )}
    </header>
  );
}
