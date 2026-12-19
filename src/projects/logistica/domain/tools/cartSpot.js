import { itemCollision } from "../hangar/placement.js";
import { halfOf } from "../hangar/floorItems.js";
import { boundsOf } from "../rooms/roomPlacement.js";

// Carrinho da caixa de ferramentas (m).
export const CART = { halfX: 0.37, halfZ: 0.24, h: 0.55, gap: 0.15 };

// Onde o carrinho para: ao lado do gaveteiro ou do quadro, virado para o mesmo lado; sem espaço ali
// (outro móvel, parede, sala), mais à frente. Devolve { x, z, rotation } e pair, o conjunto que a
// câmera mostra: { x, z } do meio e w, a largura.
export function cartSpot(layout, cabinet) {
  const a = ((cabinet.rotation || 0) * Math.PI) / 180;
  const half = halfOf("cabinet", cabinet);
  const aside = half.halfX + CART.gap + CART.halfX;
  const ahead = half.halfZ + CART.gap + CART.halfZ;
  const at = (x, z) => ({ x: cabinet.x + Math.cos(a) * x + Math.sin(a) * z, z: cabinet.z - Math.sin(a) * x + Math.cos(a) * z });
  const spots = [[aside, 0.1], [-aside, 0.1], [aside, ahead], [-aside, ahead]];
  const b = boundsOf(layout);
  const free = ([x, z]) => {
    const p = at(x, z);
    return p.x > b.minX + 0.5 && p.x < b.maxX - 0.5 && p.z > b.minZ + 0.5 && p.z < b.maxZ - 0.5 && !itemCollision({ ...p, rotation: cabinet.rotation || 0, halfX: CART.halfX, halfZ: CART.halfZ }, layout);
  };
  const [x, z] = spots.find(free) || spots[2];
  return { ...at(x, z), rotation: cabinet.rotation || 0, pair: { ...at((x - Math.sign(x) * (half.halfX - CART.halfX)) / 2, 0), w: aside + half.halfX + CART.halfX } };
}
