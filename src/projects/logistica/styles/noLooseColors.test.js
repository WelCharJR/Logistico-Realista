import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// Cor solta (hex, rgb/rgba com número) só em 00-tokens.css: o resto usa os tokens, senão o tema
// escuro fica com pedaços claros. PENDING: arquivos ainda não migrados (esvazia até zerar).
const PENDING = [
  "01-topbar.css", "02-tools.css", "03-cards.css", "04-nav-card.css", "05-drawer.css", "06-kanban-modal.css", "07-responsive.css", "08-hold-timelapse.css",
  "09-clean-screen.css", "10-dev.css", "11-search-memory.css", "12-signature.css", "14-inventory-groups.css", "15-site.css", "16-cabinet.css", "17-account.css",
  "19-mobile-app.css",
];
const LOOSE = /#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d/g;
const dir = new URL("./", import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith(".css") && f !== "00-tokens.css");

test("nenhum arquivo de estilo (fora os tokens e os pendentes) usa cor solta", () => {
  for (const f of files) {
    const css = readFileSync(new URL(f, dir), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const found = css.match(LOOSE) || [];
    if (PENDING.includes(f)) assert.ok(found.length > 0, f + " já está sem cor solta: tire da lista PENDING");
    else assert.deepEqual(found, [], f + " usa cor solta");
  }
});
