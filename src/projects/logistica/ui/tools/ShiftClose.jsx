import { useEffect, useState } from "react";
import { ClipboardCheck, History } from "lucide-react";
import { useCheckouts } from "./checkoutContext.js";
import { useBusy } from "./useBusy.js";
import { NOTE_MAX, closingText } from "../../domain/tools/shiftClose.js";
import { durationText } from "../../domain/tools/checkouts.js";

const ago = (iso, now) => "há " + durationText(Math.floor((now - Date.parse(iso)) / 3600e3));

// Fechamento de turno no rodapé da Conferência FOD: o último fechamento, "Fechar turno" (observação
// opcional, confirma a foto do que está fora agora) e os últimos fechamentos do hangar.
// groups = fodByArea(...) que o painel está mostrando.
export default function ShiftClose({ groups }) {
  const co = useCheckouts();
  const [busy, run] = useBusy();
  const [step, setStep] = useState(null); // null | "form" | "history"
  const [note, setNote] = useState("");
  const cl = co?.closings;
  const hangar = co?.activeId;
  useEffect(() => (setStep(null), setNote("")), [hangar]); // trocou de hangar: a observação era do outro
  if (!cl || cl.status === "off") return null;
  const canClose = cl.status === "ready" || cl.status === "error";
  const last = cl.list[0];
  const out = groups.reduce((n, g) => n + g.items.length, 0);
  const confirm = () =>
    run(async () => {
      if (await cl.close({ groups, note, buildingName: co.hangarName })) (setStep(null), setNote(""));
    });
  return (
    <footer className="log-shift">
      {last ? (
        <p className={"log-shift-last" + (last.clean ? " ok" : " out")}>
          Último fechamento: <b>{last.byName}</b> · {ago(last.at, co.now)} · {closingText(last)}
        </p>
      ) : (
        <p className="log-shift-last">
          {cl.status === "loading" ? "Carregando os fechamentos…" : cl.status === "error" ? "Sem conexão: os últimos fechamentos não carregaram." : "Nenhum turno fechado neste hangar ainda."}
        </p>
      )}
      {step === "form" ? (
        <div className="log-shift-form">
          <b>{out ? `Fechar com ${out} ${out === 1 ? "ferramenta fora" : "ferramentas fora"}?` : "Tudo no lugar: fechar o turno?"}</b>
          <textarea value={note} maxLength={NOTE_MAX} rows={2} onChange={(e) => setNote(e.target.value)} placeholder="Observação (opcional): ex. broca de 3 mm quebrou, foi para o descarte" aria-label="Observação do fechamento" />
          <div className="log-shift-actions">
            <button className="log-btn ghost" onClick={() => setStep(null)} disabled={busy}>
              Cancelar
            </button>
            <button className="log-btn primary" onClick={confirm} disabled={busy || !canClose}>
              <ClipboardCheck size={15} /> Confirmar fechamento
            </button>
          </div>
        </div>
      ) : (
        <div className="log-shift-actions">
          {cl.list.length > 0 && (
            <button className={"log-btn ghost" + (step === "history" ? " on" : "")} onClick={() => setStep((s) => (s === "history" ? null : "history"))} aria-expanded={step === "history"}>
              <History size={15} /> Últimos
            </button>
          )}
          <button className="log-btn primary" onClick={() => setStep("form")} disabled={!canClose}>
            <ClipboardCheck size={15} /> Fechar turno
          </button>
        </div>
      )}
      {step === "history" && (
        <ul className="log-shift-history">
          {cl.list.map((c) => (
            <li key={c.id} className={c.clean ? "ok" : "out"}>
              <span>
                <b>{c.byName}</b> · {new Date(c.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
              </span>
              <small>{closingText(c)}</small>
              {c.items.length > 0 && <small>{c.items.map((i) => i.tool + (i.badge ? ` (${i.badge})` : "")).join(", ")}</small>}
              {c.note && <small className="log-shift-note">“{c.note}”</small>}
            </li>
          ))}
        </ul>
      )}
    </footer>
  );
}
