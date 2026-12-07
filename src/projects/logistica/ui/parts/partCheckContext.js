import { createContext, useContext } from "react";

// Quem abre a janela "Conferir peça" (o app fornece; sem fornecedor o botão não aparece).
export const PartCheckContext = createContext(null);
export const usePartCheckOpen = () => useContext(PartCheckContext);
