import { useState } from "react";
import { UPLOAD } from "../../domain/parts/partSource.js";

const mb = (b) => (b / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 });

// Cadastro (ou troca) do modelo 3D de um código: GLB ou STL até 5 MB, unidade, acabamento e cor.
export default function UploadModel({ check, replacing, onDone }) {
  const [file, setFile] = useState(null);
  const [unit, setUnit] = useState("mm");
  const [finish, setFinish] = useState("");
  const [color, setColor] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async (e) => {
    e.preventDefault();
    if (!file) return setError("Escolha um arquivo .glb ou .stl.");
    setBusy(true);
    setError("");
    const r = await check.upload(file, { unit, finish: finish.trim(), color: color || null });
    if (!r) return setBusy(false);
    setBusy(false);
    if (r.error) setError(r.error);
    else onDone?.(r.warning);
  };
  return (
    <form className="log-part-upload" onSubmit={send}>
      <strong>{replacing ? "Trocar o modelo" : "Cadastrar modelo"}</strong>
      <label>
        Arquivo (.glb ou .stl, até 5 MB)
        <input type="file" accept=".glb,.stl" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      <label>
        Unidade do arquivo
        <select value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="mm">milímetros (mm)</option>
          <option value="m">metros (m)</option>
        </select>
      </label>
      <label>
        Acabamento
        <input value={finish} onChange={(e) => setFinish(e.target.value)} placeholder="Ex.: alumínio anodizado azul" />
      </label>
      <label className="log-part-color">
        Cor (opcional; pinta a peça inteira)
        <input type="color" value={color || "#9aa0a6"} onChange={(e) => setColor(e.target.value)} />
      </label>
      <small>
        Espaço usado: {mb(check.usedBytes)} MB de {mb(UPLOAD.totalMax)} MB
      </small>
      {error && <p className="log-part-error" role="alert">{error}</p>}
      <button type="submit" className="primary" disabled={busy}>{busy ? "Enviando…" : "Enviar"}</button>
    </form>
  );
}
