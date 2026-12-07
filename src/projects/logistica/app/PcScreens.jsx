import SiteScreen from "./SiteScreen.jsx";
import HangarScreen from "./HangarScreen.jsx";

// Telas do PC num pedaço próprio do build (o celular não baixa). As duas saem do mesmo componente
// preguiçoso: entrar num hangar não "suspende" a tela, então o pátio não some e o voo não se perde.
export default function PcScreens({ site, hangar, hangarKey }) {
  return (
    <>
      {site && <SiteScreen {...site} />}
      {hangar && <HangarScreen key={hangarKey} {...hangar} />}
    </>
  );
}
