import SearchBox from "../shell/SearchBox.jsx";
import ModeSwitch from "./ModeSwitch.jsx";

// Topo do celular: só a busca de produtos e o Ver | Editar.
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
        placeholder="Buscar produto…"
      />
      <ModeSwitch viewOnly={viewOnly} onChange={onToggle} />
    </header>
  );
}
