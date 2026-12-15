import { AREA_TYPES } from "../../domain/hangar/stationLayout.js";
import { areaLabel } from "../../domain/hangar/areaMembers.js";

// "Área: Asa KC-390" com a bolinha na cor do tipo da área (abaixo do título do card do item).
export default function AreaTag({ area }) {
  const color = area ? (AREA_TYPES[area.type] || AREA_TYPES.generic).color : null;
  return (
    <small className={"log-area-tag" + (area ? "" : " none")}>
      {area && <i aria-hidden="true" style={{ background: color }} />}
      {areaLabel(area)}
    </small>
  );
}
