import { useEffect, useState } from "react";

// Celular = a tela estreita do layout de celular (o mesmo 820px do CSS). Segue a rotação da tela.
const QUERY = "(max-width: 820px)";
const matches = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches;

export function useIsPhone() {
  const [phone, setPhone] = useState(matches);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(QUERY);
    const onChange = () => setPhone(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return phone;
}
