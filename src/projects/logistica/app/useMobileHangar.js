import { useEffect, useRef, useState } from "react";
import { useIsPhone } from "./useIsPhone.js";

// Estado do celular na tela do hangar: se é celular, a altura da folha e os refs que a cena lê
// (insetFnRef: altura da folha por cima; phoneRef: arrastar gira a câmera em vez de mover móveis).
// routeOpen: andando, o card da rota aberto na folha (senão fica só a etiqueta).
export function useMobileHangar({ selected }) {
  const phone = useIsPhone();
  const [sheet, setSheet] = useState("low");
  const [routeOpen, setRouteOpen] = useState(false);
  const insetFnRef = useRef(() => {});
  const insetRef = useRef(0); // última altura por cima da cena (a cena refeita começa daqui)
  const setInset = (px) => {
    insetRef.current = px;
    insetFnRef.current(px);
  };
  const phoneRef = useRef(phone);
  phoneRef.current = phone;
  // selecionar abre a folha até a metade; tirar a seleção baixa para o resumo
  useEffect(() => setSheet(selected ? "mid" : "low"), [selected]);
  // voltou para o PC: a cena sem deslocamento
  useEffect(() => {
    if (!phone) setInset(0);
  }, [phone]);
  // chegou ao destino: a folha sobe com o conteúdo
  const arrived = () => {
    setRouteOpen(false);
    setSheet("mid");
  };
  return { phone, sheet, setSheet, routeOpen, setRouteOpen, arrived, setInset, refs: { insetFnRef, insetRef, phoneRef } };
}
