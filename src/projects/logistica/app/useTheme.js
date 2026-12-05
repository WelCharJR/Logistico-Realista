import { useEffect, useRef, useState } from "react";
import { THEME_COLOR, THEME_KEY, otherTheme, pickTheme } from "../domain/ui/theme.js";

const DARK = "(prefers-color-scheme: dark)";
const systemDark = () => typeof matchMedia === "function" && matchMedia(DARK).matches;
const readSaved = () => {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null; // navegação privada / bloqueado: segue o sistema
  }
};
function apply(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
}

// Tema do app. O script do index.html já aplicou antes da primeira pintura; aqui só continua:
// toggle() troca e guarda; sem escolha guardada, acompanha o tema do sistema quando ele muda.
export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || pickTheme({ saved: readSaved(), systemDark: systemDark() }));
  useEffect(() => apply(theme), [theme]);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const media = matchMedia(DARK);
    const onChange = () => {
      if (readSaved() !== "light" && readSaved() !== "dark") setTheme(media.matches ? "dark" : "light");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  const toggle = () => {
    // as cores mudam suaves por um instante (sem mexer nas outras transições do app)
    const root = document.documentElement;
    root.classList.add("log-theme-switch");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => root.classList.remove("log-theme-switch"), 260);
    setTheme((t) => {
      const next = otherTheme(t);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // sem onde guardar: vale só nesta sessão
      }
      return next;
    });
  };
  return { theme, toggle };
}
