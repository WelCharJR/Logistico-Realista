import { createContext, useContext } from "react";

// Retiradas de ferramentas (o app fornece; sem fornecedor o card usa só o "Quem pegou?" antigo).
export const CheckoutContext = createContext(null);
export const useCheckouts = () => useContext(CheckoutContext);
