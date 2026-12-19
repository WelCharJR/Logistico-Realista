import { X } from "lucide-react";

const LEGEND = [
  ["filled", "Caixa com material"],
  ["empty", "Caixa vazia"],
  ["tag-low", "Etiqueta: acabando"],
  ["tag-out", "Etiqueta: acabou"],
  ["tag-unknown", "Sem conferência"],
  ["route", "Rota logística"],
  ["road", "Estrada · pessoas"],
  ["area", "Área demarcada"],
];

// "Como usar": o mouse, os kanbans (com a legenda das cores) e a caixa de ferramentas.
export default function HelpCard({ onClose }) {
  return (
    <aside className="log-card log-detail-card log-legend">
      <header>
        <div>
          <h3>Como usar</h3>
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar ajuda">
          <X size={16} />
        </button>
      </header>
      <section>
        <h4>Câmera</h4>
        <p>Arraste para deslizar · botão direito gira e inclina · a roda aproxima.</p>
      </section>
      <section>
        <h4>Kanbans</h4>
        <p>Clique numa estante ou numa caixa para ver os detalhes. Dois cliques aproximam a câmera.</p>
        <ul>
          {LEGEND.map(([sw, label]) => (
            <li key={sw}>
              <i className={"sw " + sw} /> {label}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h4>Caixa de ferramentas</h4>
        <ol>
          <li>Clique num gaveteiro ou quadro e em <b>Abrir caixa</b>.</li>
          <li>Toque nas ferramentas que vai usar: elas vão para a gaveta aberta da caixa. A tampa também abre e guarda ferramentas.</li>
          <li><b>Levar</b> registra a retirada no seu nome. Antes disso, ninguém sabe que estão com você.</li>
          <li>Para devolver: <b>Devolver</b>, toque em cada uma dentro da caixa e confirme.</li>
        </ol>
      </section>
    </aside>
  );
}
