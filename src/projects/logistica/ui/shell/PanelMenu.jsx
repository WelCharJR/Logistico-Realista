import { useState } from "react";
import { LayoutGrid, Navigation, Package, PackagePlus, ShieldCheck, Wrench } from "lucide-react";
import { useDismiss } from "../common/useDismiss.js";
import { useReplenishCtx } from "../replenish/replenishContext.js";
import { useCheckouts } from "../tools/checkoutContext.js";
import { menuTone, panelItems } from "./panelItems.js";

const ICON = { rota: Navigation, materiais: Package, reposicao: PackagePlus, fod: ShieldCheck, caixa: Wrench };
const DOT = { red: "há ferramenta atrasada", amber: "há itens esperando" };

// Menu do painel (topo do PC): rota, materiais, reposição, FOD e caixa num botão só, para a busca
// ficar em primeiro plano.
export default function PanelMenu({ toolbox, navOpen, onOpenNav, onOpenInventory }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  const items = panelItems({ navOpen, onOpenNav, onOpenInventory, rep: useReplenishCtx(), co: useCheckouts(), toolbox });
  const tone = menuTone(items);
  return (
    <div className="log-pop-anchor" ref={ref}>
      <button className={"log-btn ghost log-panel-btn" + (open ? " on" : "")} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" aria-label={"Menu" + (tone ? `: ${DOT[tone]}` : "")} title="Rota, materiais, reposição, FOD e caixa de ferramentas">
        <LayoutGrid size={16} /> <span>Menu</span>
        {tone && <i className={"log-menu-dot tone-" + tone} aria-hidden="true" />}
      </button>
      {open && (
        <div className="log-pop log-menu log-panel-menu" role="menu">
          {items.map(({ id, label, hint, count, tone: itemTone, on, run }) => {
            const Icon = ICON[id];
            return (
              <button key={id} role="menuitem" className={on ? "on" : ""} onClick={() => (setOpen(false), run())}>
                <Icon size={16} />
                <span>
                  {label}
                  <small>{hint}</small>
                </span>
                {count > 0 && <b className={"log-menu-count" + (itemTone ? " tone-" + itemTone : "")}>{count > 99 ? "99+" : count}</b>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
