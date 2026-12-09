import { Clock, Play, Plus, Route, Trash2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { cartOverlaps, cartSummary, clock, normalizeCart } from "../../domain/replenish/cart.js";

const DAYS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

// Horários do carrinho deste hangar (editores).
function CartTimes({ cart, onSave }) {
  const [time, setTime] = useState("08:00");
  const c = normalizeCart(cart);
  const toggleDay = (d) => onSave({ ...c, days: c.days.includes(d) ? c.days.filter((x) => x !== d) : [...c.days, d] });
  return (
    <details className="log-cart-times">
      <summary>
        <Clock size={14} /> Horários do carrinho
      </summary>
      <ul>
        {c.times.map((t) => (
          <li key={t}>
            <b>{t}</b>
            <button type="button" className="log-icon-btn" aria-label={`Tirar ${t}`} onClick={() => onSave({ ...c, times: c.times.filter((x) => x !== t) })}>
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
      <div className="log-cart-add">
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Novo horário" />
        <button type="button" className="log-btn" onClick={() => onSave({ ...c, times: [...c.times, time] })}>
          <Plus size={14} /> Horário
        </button>
      </div>
      <div className="log-cart-days" role="group" aria-label="Dias com carrinho">
        {DAYS.map((d, i) => (
          <button key={d} type="button" className={c.days.includes(i + 1) ? "on" : ""} aria-pressed={c.days.includes(i + 1)} onClick={() => toggleDay(i + 1)}>
            {d}
          </button>
        ))}
      </div>
    </details>
  );
}

// Topo do painel no hangar: próximo carrinho, ver a rota/volta, aviso de horário atropelado e horários.
export default function CartHeader({ rep }) {
  const id = rep.activeId;
  const plan = rep.cartOf(id);
  const now = new Date(rep.now);
  const shown = plan?.rounds.find((r) => r.endAt > now) || null;
  const others = [...(rep.allCarts?.() || [])];
  const clash = plan ? cartOverlaps(others).filter((o) => o.a === id || o.b === id) : [];
  return (
    <div className="log-cart-head">
      <p>
        <Clock size={15} /> {cartSummary(plan?.cart, plan?.rounds || [], now)}
      </p>
      {shown && (
        <div className="log-rep-actions">
          <button type="button" className={"log-btn" + (rep.cartView?.mode === "route" ? " on" : "")} onClick={() => rep.showCart(rep.cartView?.mode === "route" ? null : "route")}>
            <Route size={14} /> Ver rota do carrinho
          </button>
          <button type="button" className="log-btn" onClick={() => rep.showCart("replay")}>
            <Play size={14} /> Ver a volta
          </button>
        </div>
      )}
      {clash.map((o) => (
        <p key={o.a + o.b + o.at} className="log-room-warn">
          <TriangleAlert size={14} /> Carrinho em dois hangares ao mesmo tempo ({o.a} e {o.b}, {o.at})
        </p>
      ))}
      {rep.can("combos") && <CartTimes cart={plan?.cart} onSave={(c) => rep.saveCart(id, c)} />}
      {shown && (
        <small className="log-rep-note">
          Saída {clock(shown.departAt)} · volta termina {shown.estimate ? "por volta das " : ""}
          {clock(shown.endAt)}
        </small>
      )}
    </div>
  );
}
