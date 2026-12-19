import { useState } from "react";
import { LogIn, LogOut } from "lucide-react";
import { useCheckouts } from "./checkoutContext.js";
import { useBusy } from "./useBusy.js";
import { askBadges } from "./askBadges.js";
import { badgeText, badgeUse } from "../../domain/tools/badges.js";
import { areaOfItem, areaTitle } from "../../domain/hangar/areaMembers.js";
import { canGiveBack, durationText, outInfo, takeProblem, toolKey } from "../../domain/tools/checkouts.js";

const when = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const hoursBetween = (a, b) => Math.floor(Math.max(0, Date.parse(b) - Date.parse(a)) / 3600e3);

// Sem nuvem (ou controle ainda não ligado): "Quem pegou?" digitado, como antes (só no modo editar).
function TypedOut({ tool, cab, viewOnly }) {
  const [who, setWho] = useState("");
  if (viewOnly) return null;
  if (tool.out)
    return (
      <button className="log-btn" onClick={cab.checkIn}>
        <LogIn size={15} /> Devolvida ao lugar
      </button>
    );
  return (
    <form
      className="log-out-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (who.trim()) cab.checkOut(who), setWho("");
      }}
    >
      <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="Quem pegou?" aria-label="Quem pegou a ferramenta" />
      <button className="log-btn" type="submit" disabled={!who.trim()}>
        <LogOut size={15} /> Saída
      </button>
    </form>
  );
}

// Retirar e devolver no nome da conta (controle contra FOD), também fora do modo editar.
export default function ToolCheckout({ tool, cabinet, cab, viewOnly }) {
  const co = useCheckouts();
  const layout = cab.layout;
  const suggested = areaOfItem(layout, cabinet.id);
  const [areaId, setAreaId] = useState(suggested?.id || "");
  const [busy, run] = useBusy();
  if (!co || co.mode === "local") return <TypedOut tool={tool} cab={cab} viewOnly={viewOnly} />;
  if (co.mode === "wait")
    return (
      <p className="log-checkout-wait" role="status">
        {co.status === "error" ? "Sem conexão com as retiradas. Tente de novo em instantes." : "Carregando as retiradas…"}
      </p>
    );

  const key = toolKey(cab.buildingId, cabinet.id, tool.id);
  const open = co.open(cab.buildingId, layout);
  const c = open.get(key);
  const past = co.history(cab.buildingId, cabinet.id, tool.id).filter((h) => h.returnedAt).slice(0, 3);

  let now;
  if (c) {
    const info = outInfo(c, co.now);
    now = (
      <div className={"log-checkout-out" + (info.overdue ? " late" : "")} role="status">
        <b>Com {info.who || "alguém"}</b>
        <span>
          {info.areaName || "Sem área"} · há {durationText(info.hours)}
          {info.overdue && " · atrasada"}
        </span>
        {badgeText(c) && <small>{badgeText(c)}</small>}
        {c.legacy && <small>Registro antigo{canGiveBack(c, co) ? "" : " — um editor devolve"}</small>}
        {canGiveBack(c, co) && (
          <button className="log-btn" disabled={busy} onClick={() => run(() => co.giveBack(c))}>
            <LogIn size={15} /> Devolver
          </button>
        )}
      </div>
    );
  } else {
    const problem = takeProblem(tool, open, key, co.now);
    const area = (layout.areas || []).find((a) => a.id === areaId) || null;
    // passou das 15 chapinhas: pergunta de quem é a emprestada
    const take = async () => {
      if (!badgeUse(co.mine(null, cab.buildingId, layout), 1).over) return co.take(cab.buildingId, cabinet, tool, area);
      const owners = await askBadges([{ key, tool }], co.names(), "Retirar");
      return owners && co.take(cab.buildingId, cabinet, tool, area, owners.get(key));
    };
    now = (
      <div className="log-checkout-take">
        <label>
          Vai usar em
          <select value={area ? areaId : ""} onChange={(e) => setAreaId(e.target.value)} disabled={busy}>
            <option value="">Sem área</option>
            {(layout.areas || []).map((a) => (
              <option key={a.id} value={a.id}>
                {areaTitle(a)}
              </option>
            ))}
          </select>
        </label>
        <button className="log-btn primary" disabled={busy || !!problem} onClick={() => run(take)}>
          <LogOut size={15} /> Retirar
        </button>
        {problem && <small className="log-checkout-problem">{problem}</small>}
      </div>
    );
  }
  return (
    <section className="log-checkout" aria-label="Retirada da ferramenta">
      {now}
      {past.length > 0 && (
        <ul className="log-checkout-history" aria-label="Últimas retiradas">
          {past.map((h) => (
            <li key={h.id}>
              <span>{h.takenByName}</span>
              <em>
                {when(h.takenAt)} · {durationText(hoursBetween(h.takenAt, h.returnedAt))} fora
              </em>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
