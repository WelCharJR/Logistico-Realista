import { Toaster } from "sonner";

// Avisos do app (Sonner): um por vez, no alto, somem sozinhos e saem arrastando no celular.
export default function Notices({ theme, mobile }) {
  return (
    <Toaster
      theme={theme === "dark" ? "dark" : "light"}
      position="top-center"
      offset={mobile ? 64 : 84}
      mobileOffset={{ top: 64 }}
      duration={3500}
      visibleToasts={1}
      toastOptions={{ className: "log-toast" }}
    />
  );
}
