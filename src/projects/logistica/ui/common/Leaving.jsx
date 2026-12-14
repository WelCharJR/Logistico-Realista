import { useEffect, useState } from "react";

// Mantém um painel na tela por um instante depois de fechar, para ele sair animado (o CSS lê
// [data-leaving]): <Leaving value={x}>{(x) => <Painel .../>}</Leaving>. value: o que abre o painel
// (true ou o objeto mostrado); ao virar null/false, o último valor continua por `ms` e depois sai.
export default function Leaving({ value, ms = 200, children }) {
  const [shown, setShown] = useState(value);
  if (value && shown !== value) setShown(value); // abriu ou mudou: mostra o atual
  const leaving = !value && Boolean(shown);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setShown(null), ms);
    return () => clearTimeout(t);
  }, [leaving, ms]);
  if (!shown) return null;
  return (
    <div className="log-leaving" data-leaving={leaving ? "" : undefined}>
      {children(shown)}
    </div>
  );
}
