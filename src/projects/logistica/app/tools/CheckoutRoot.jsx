import { useToolCheckouts } from "./useToolCheckouts.js";
import { CheckoutContext } from "../../ui/tools/checkoutContext.js";

// Dá as retiradas de ferramentas a toda a árvore (card da ferramenta, Falta no 3D, Conferência FOD).
export default function CheckoutRoot({ args, children }) {
  const value = useToolCheckouts(args);
  return <CheckoutContext.Provider value={value}>{children}</CheckoutContext.Provider>;
}
