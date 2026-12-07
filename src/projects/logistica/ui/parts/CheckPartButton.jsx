import { ScanSearch } from "lucide-react";
import { usePartCheckOpen } from "./partCheckContext.js";

// "Conferir peça": abre uma unidade fiel do produto guardado (código ou, sem código, o nome).
export default function CheckPartButton({ code, name, className = "log-check-part" }) {
  const open = usePartCheckOpen();
  const key = (code || name || "").trim();
  if (!open || !key) return null;
  return (
    <button type="button" className={className} onClick={() => open(key, name || "")} title="Ver uma unidade da peça para conferir se o produto guardado é o certo">
      <ScanSearch size={15} /> Conferir peça
    </button>
  );
}
