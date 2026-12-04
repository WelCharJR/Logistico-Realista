import * as THREE from "three";

// Espuma de controle de FOD: placa escura com um recorte no formato (retângulo arredondado) de cada
// ferramenta; o fundo de cada recorte é amarelo, então um recorte vazio salta aos olhos.
// Origem: centro da placa embaixo; x para a direita, z para a frente da gaveta (como packDrawer).
// spots: [{ toolId, x, z, w, d, h }] · cutDepth(spot) = profundidade do recorte.
// Tudo o que é criado aqui é da gaveta aberta: dispose() libera.

const TOP = "#24272d";
const FLOOR = "#f0b429";

function roundedRect(shape, x, y, w, h, r) {
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
}

export function buildFoam({ w, d, thickness, spots, cutDepth }) {
  const group = new THREE.Group();
  const top = new THREE.MeshStandardMaterial({ color: TOP, roughness: 0.95 });
  const floor = new THREE.MeshStandardMaterial({ color: FLOOR, roughness: 0.9 });
  const maxCut = Math.min(thickness - 0.004, Math.max(0.004, ...spots.map(cutDepth)));
  // camada de baixo (amarela) e a de cima (escura) com os furos
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, thickness - maxCut, d), floor);
  base.position.y = (thickness - maxCut) / 2;
  group.add(base);
  const shape = new THREE.Shape();
  roundedRect(shape, -w / 2, -d / 2, w, d, 0.004);
  for (const s of spots) {
    const hole = new THREE.Path();
    roundedRect(hole, s.x - s.w / 2 - 0.004, -s.z - s.d / 2 - 0.004, s.w + 0.008, s.d + 0.008, Math.min(0.012, s.d / 3));
    shape.holes.push(hole);
  }
  const layer = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: maxCut, bevelEnabled: false, curveSegments: 3 }), top);
  layer.rotation.x = -Math.PI / 2;
  layer.position.y = thickness - maxCut;
  group.add(layer);
  // fundo de cada recorte na altura certa (recortes mais rasos que o maior ganham um degrau)
  const floors = spots.map((s) => {
    const cut = Math.min(maxCut, cutDepth(s));
    const fill = Math.max(0.002, maxCut - cut);
    const m = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.008, fill, s.d + 0.008), floor);
    m.position.set(s.x, thickness - maxCut + fill / 2, s.z);
    m.userData = { toolId: s.toolId, hole: true, floorY: thickness - maxCut + fill }; // topo do fundo do recorte
    group.add(m);
    return m;
  });
  for (const o of group.children) o.receiveShadow = true;
  return {
    group,
    floors,
    dispose() {
      group.traverse((o) => o.geometry?.dispose());
      top.dispose();
      floor.dispose();
    },
  };
}
