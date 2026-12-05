import { useEffect, useState } from "react";

// Aviso curto do celular ("Posição salva.", "Não cabe aqui"): aparece e some sozinho em 2,5 s.
export default function Toast({ text }) {
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (!text) return;
    setShown(text);
    const id = setTimeout(() => setShown(null), 2500);
    return () => clearTimeout(id);
  }, [text]);
  if (!shown) return null;
  return (
    <p className="log-m-toast" role="status" key={shown}>
      {shown}
    </p>
  );
}
