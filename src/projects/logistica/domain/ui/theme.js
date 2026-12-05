// Tema claro/escuro do app: a escolha guardada vale; sem ela (ou inválida), segue o sistema.
// O index.html repete pickTheme num script pequeno, para aplicar o tema antes de a página aparecer.
export const THEME_KEY = "logistico:theme";
export const THEME_COLOR = { light: "#fafafa", dark: "#0a0a0b" }; // barra do navegador/celular

export const pickTheme = ({ saved, systemDark }) => (saved === "light" || saved === "dark" ? saved : systemDark ? "dark" : "light");
export const otherTheme = (t) => (t === "dark" ? "light" : "dark");
