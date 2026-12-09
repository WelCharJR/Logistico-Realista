import { createContext, useContext } from "react";

// Fila de reposição (o app fornece; sem fornecedor os botões de reposição não aparecem).
export const ReplenishContext = createContext(null);
export const useReplenishCtx = () => useContext(ReplenishContext);
