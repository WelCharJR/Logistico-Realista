import { Check, PackageCheck, PackagePlus, Truck, X } from "lucide-react";
import { useState } from "react";
import { queueRows } from "../../domain/replenish/queue.js";
import { clock, roundOf } from "../../domain/replenish/cart.js";
import CartHeader from "./CartHeader.jsx";

const FEW = 8; // sugestões visíveis antes do "Ver todas"
const KIND = { pedido: "Pedido", recorrente: "Recorrente", sugestao: "Sugestão" };
const GROUPS = [
  ["pedido", "Pedidos das áreas"],
  ["recorrente", "Reposição recorrente"],
  ["sugestao", "Sugestões (acabando ou acabou)"],
];

function ago(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const min = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} d`;
}

function cartLine(rep, item) {
  const r = item.kind !== "sugestao" && roundOf(item, rep.cartOf(item.buildingId)?.rounds || []);
  return r ? `No carrinho das ${clock(r.departAt)}` : "";
}

function Actions({ rep, item }) {
  const btn = (label, Icon, fn, cls = "") => (
    <button type="button" className={"log-btn " + cls} onClick={() => fn(item)}>
      <Icon size={14} /> {label}
    </button>
  );
  const pescador = item.targetKind === "pescador";
  return (
    <div className="log-rep-actions">
      {item.kind === "sugestao" && rep.can("request") && btn("Pedir", PackagePlus, (i) => rep.request(i))}
      {item.kind !== "sugestao" && rep.can("attend", item) && pescador && item.status === "aberto" && btn("Recolhido", Truck, rep.pickUp, "primary")}
      {rep.can("attend", item) && (!pescador || item.status === "recolhido") && item.kind !== "sugestao" && btn(pescador ? "Devolvido" : "Atendido", PackageCheck, rep.attend, "primary")}
      {pescador && item.status === "recolhido" && rep.can("attend", item) && btn("Cheia, pronta para voltar", PackageCheck, rep.markReady)}
      {item.kind !== "sugestao" && item.status === "aberto" && rep.canCancel(item) && btn(item.kind === "recorrente" && !item.request ? "Pular" : "Cancelar", X, rep.cancel, "ghost")}
    </div>
  );
}

// Painel "Reposição": a fila da logística (pedidos, recorrentes, sugestões), por hangar ou todos.
export default function ReplenishPanel({ rep, onClose, onGoTo }) {
  const [all, setAll] = useState(!rep.activeId);
  const [allSug, setAllSug] = useState(false);
  const rows = queueRows(rep.queue, all ? {} : { buildingId: rep.activeId });
  return (
    <aside className="log-card log-rep-panel" aria-label="Fila de reposição">
      <header>
        <div>
          <span className="log-eyebrow">Logística</span>
          <h3>Reposição</h3>
        </div>
        <button className="log-close" onClick={onClose} aria-label="Fechar reposição">
          <X size={16} />
        </button>
      </header>
      {rep.activeId && (
        <div className="log-seg" role="group" aria-label="Quais hangares">
          <button className={all ? "" : "active"} aria-pressed={!all} onClick={() => setAll(false)}>
            Este hangar
          </button>
          <button className={all ? "active" : ""} aria-pressed={all} onClick={() => setAll(true)}>
            Todos
          </button>
        </div>
      )}
      {rep.activeId && !all && <CartHeader rep={rep} />}
      <div className="log-rep-list">
        {rows.length === 0 && (
          <p className="log-rep-empty">
            <Check size={16} /> Nada para repor agora.
          </p>
        )}
        {GROUPS.map(([kind, title]) => {
          const every = rows.filter((i) => i.kind === kind);
          if (!every.length) return null;
          const cut = kind === "sugestao" && !allSug && every.length > FEW;
          const items = cut ? every.slice(0, FEW) : every;
          return (
            <section key={kind}>
              <h4>
                {title} <span>{every.length}</span>
              </h4>
              <ul>
                {items.map((item) => (
                  <li key={item.key} className={"log-rep-item kind-" + item.kind + " is-" + item.status + (item.stock ? " stock-" + item.stock : "")}>
                    <button type="button" className="log-rep-target" disabled={!onGoTo} onClick={() => onGoTo?.(item)}>
                      <span className="log-rep-kind">{item.status === "recolhido" ? "Na logística" : item.status === "pronto" ? "Cheia, esperando o carrinho" : KIND[item.kind]}</span>
                      <b>{item.label}</b>
                      <small>
                        {[cartLine(rep, item), item.sub, all && item.hangar, item.requestedBy && `por ${item.requestedBy}`, ago(item.createdAt)].filter(Boolean).join(" · ")}
                      </small>
                    </button>
                    <Actions rep={rep} item={item} />
                  </li>
                ))}
              </ul>
              {cut && (
                <button type="button" className="log-btn ghost log-rep-more" onClick={() => setAllSug(true)}>
                  Ver todas ({every.length})
                </button>
              )}
            </section>
          );
        })}
      </div>
    </aside>
  );
}
