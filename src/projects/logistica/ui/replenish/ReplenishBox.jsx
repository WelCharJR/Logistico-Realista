import { PackageCheck, PackagePlus, Repeat, Truck, X } from "lucide-react";
import { useReplenishCtx } from "./replenishContext.js";
import { boxRecurring, setBoxRecurring } from "../../domain/replenish/recurring.js";

const WEEKDAYS = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
const STAGE = { aberto: "Reposição pedida", recolhido: "Na logística", pronto: "Cheia, esperando o carrinho" };

export const everyText = (r) => (r.every === "week" ? `toda semana (${WEEKDAYS[r.day - 1]})` : `todo mês (dia ${r.day})`);

// Reposição de uma caixa (kanban ou pescador): pedir/cancelar e, para editores, o combinado recorrente.
// viewOnly ("Ver"): o combinado aparece, mas só muda no modo editar.
export default function ReplenishBox({ targetKind, target, boxId, hasMaterial = true, viewOnly = false }) {
  const rep = useReplenishCtx();
  if (!rep?.available || !rep.activeId) return null;
  const item = rep.findOpen(rep.activeId, targetKind, target.id, boxId);
  const combo = boxRecurring(target.recurring, boxId);
  const setCombo = (every, day) => rep.saveCombos(rep.activeId, targetKind, target.id, setBoxRecurring(target.recurring, boxId, every, day));
  const canCombo = rep.can("combos") && !viewOnly;
  return (
    <div className="log-rep-box">
      {item ? (
        <div className={"log-rep-state is-" + item.status}>
          <PackagePlus size={15} />
          <span>
            <b>{item.kind === "recorrente" ? "Reposição recorrente" : STAGE[item.status]}</b>
            <small>{item.requestedBy ? `por ${item.requestedBy}` : item.kind === "recorrente" ? "na fila deste período" : ""}</small>
          </span>
          {targetKind === "pescador" && item.status === "aberto" && rep.can("attend", item) && (
            <button type="button" className="log-btn primary" onClick={() => rep.pickUp(item)}>
              <Truck size={14} /> Recolhido
            </button>
          )}
          {(targetKind === "kanban" || item.status === "recolhido") && rep.can("attend", item) && (
            <button type="button" className="log-btn primary" onClick={() => rep.attend(item)}>
              <PackageCheck size={14} /> {targetKind === "kanban" ? "Atendido" : "Devolvido"}
            </button>
          )}
          {targetKind === "pescador" && item.status === "recolhido" && rep.can("attend", item) && (
            <button type="button" className="log-btn" onClick={() => rep.markReady(item)}>
              <PackageCheck size={14} /> Cheia, pronta para voltar
            </button>
          )}
          {item.status === "aberto" && rep.canCancel(item) && (
            <button type="button" className="log-btn ghost" onClick={() => rep.cancel(item)}>
              <X size={14} /> {item.kind === "recorrente" ? "Pular" : "Cancelar pedido"}
            </button>
          )}
        </div>
      ) : (
        rep.can("request") && (
          <button type="button" className="log-btn log-rep-ask" disabled={!hasMaterial} onClick={() => rep.request({ buildingId: rep.activeId, targetKind, targetId: target.id, boxId })}>
            <PackagePlus size={15} /> Pedir reposição
          </button>
        )
      )}
      {canCombo ? (
        <label className="log-rep-combo">
          <span>
            <Repeat size={14} /> Repor sempre
          </span>
          <select value={combo ? combo.every : ""} onChange={(e) => setCombo(e.target.value || null, combo?.day || 1)} aria-label="Reposição recorrente da caixa">
            <option value="">Não</option>
            <option value="week">Toda semana</option>
            <option value="month">Todo mês</option>
          </select>
          {combo && (
            <select value={combo.day} onChange={(e) => setCombo(combo.every, Number(e.target.value))} aria-label={combo.every === "week" ? "Dia da semana" : "Dia do mês"}>
              {combo.every === "week"
                ? WEEKDAYS.map((w, i) => (
                    <option key={w} value={i + 1}>
                      {w}
                    </option>
                  ))
                : Array.from({ length: 28 }, (_, i) => (
                    <option key={i} value={i + 1}>
                      dia {i + 1}
                    </option>
                  ))}
            </select>
          )}
        </label>
      ) : (
        combo && (
          <small className="log-rep-note">
            <Repeat size={13} /> Reposta {everyText(combo)}
          </small>
        )
      )}
    </div>
  );
}
