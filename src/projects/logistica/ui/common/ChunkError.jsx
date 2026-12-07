import { Component } from "react";
import { RefreshCw } from "lucide-react";

// Uma parte do app não carregou (sem internet na primeira visita, ou versão trocada no meio):
// em vez da tela branca, um aviso com o botão de recarregar. Usa o visual do aviso de versão.
export default class ChunkError extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="log-update" role="alert">
        <span>Não foi possível abrir esta parte do app</span>
        <button type="button" onClick={() => location.reload()}>
          <RefreshCw size={14} aria-hidden="true" /> Recarregar
        </button>
      </div>
    );
  }
}
