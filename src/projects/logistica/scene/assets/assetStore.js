import * as THREE from "three";
import { trackLoad } from "../core/loadTracker.js";

// Recursos CC0 em public/recursos/ (no git, já reduzidos para o site; o `npm run recursos` baixa de novo). Tudo é
// opcional: o que não carregar volta nulo e a cena fica com o visual de antes. Um único aviso no
// console lista o que faltou (por rodada de carregamento).
export const TEXTURE_IDS = ["grama", "asfalto", "asfalto-pista", "concreto", "terra", "telhado", "parede", "plantacao"];
const TREE_IDS = ["arvore-1", "arvore-2", "arvore-3"];
const ANISOTROPY = 8;
// O pátio instancia ~1500 árvores (e o GTAO e a sombra desenham cada uma de novo): acima disto por
// árvore, o modelo derruba a placa. Modelos fotogramétricos (milhões de triângulos) ficam de fora e
// as árvores simples continuam.
export const MAX_TREE_TRIS = 4000;

// Triângulos de um modelo já carregado.
export function objectTriangles(object) {
  let tris = 0;
  object.traverse((o) => {
    const g = o.isMesh ? o.geometry : null;
    if (g) tris += Math.floor((g.index?.count ?? g.attributes.position?.count ?? 0) / 3);
  });
  return tris;
}

// Triângulos de um glTF, só pelo JSON (sem baixar o .bin).
export function treeTriangles(gltf) {
  let tris = 0;
  for (const mesh of gltf?.meshes ?? [])
    for (const p of mesh.primitives ?? []) {
      const acc = gltf.accessors?.[p.indices ?? p.attributes?.POSITION];
      tris += Math.floor((acc?.count ?? 0) / 3);
    }
  return tris;
}

export function assetPaths(id, base = "/recursos/") {
  const dir = `${base}${id}/`;
  if (id === "ceu") return { hdr: `${dir}ceu.hdr` };
  // .glb primeiro (pacotes low-poly baixados à mão); .gltf é o que o `npm run recursos` grava
  if (id.startsWith("arvore-")) return { glb: `${dir}arvore.glb`, gltf: `${dir}arvore.gltf` };
  return { cor: `${dir}cor.jpg`, normal: `${dir}normal.jpg`, aspereza: `${dir}aspereza.jpg`, ao: `${dir}ao.jpg` };
}

const settle = (p) => p.then((v) => v, () => null);

function prepare(tex, srgb) {
  if (!tex) return null;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = ANISOTROPY;
  return tex;
}

export function createAssetStore({ base = "/recursos/", loadTexture, loadHdr, loadGltf, loadJson = () => Promise.resolve({}), warn = console.warn } = {}) {
  const cache = new Map();
  const missing = new Set();
  const warned = new Set();
  const notes = []; // avisos além da falta (ex.: árvore pesada demais), entram no mesmo aviso
  let pending = 0;
  let installed = null;
  // A lista que o `npm run recursos` grava (vai no git junto). Sem ela (cópia sem public/recursos),
  // nada é pedido: seriam ~30 pedidos que só dão erro a cada abertura.
  const manifest = () => (installed ??= settle(loadJson(`${base}recursos-instalados.json`)).then((j) => (j && typeof j === "object" ? j : null)));
  const info = () => manifest().then((j) => j ?? {});
  const absent = async (id) => {
    if (await manifest()) return false;
    missing.add(id);
    return true;
  };

  const flush = () => {
    if (pending > 0) return;
    const fresh = [...missing].filter((id) => !warned.has(id));
    const extra = notes.splice(0);
    if (!fresh.length && !extra.length) return;
    fresh.forEach((id) => warned.add(id));
    const parts = fresh.length ? [`Recursos visuais ausentes (rode "npm run recursos"): ${fresh.join(", ")}`] : [];
    warn([...parts, ...extra].join("\n"));
  };
  // Conta o carregamento em andamento; ao terminar o último, avisa uma vez.
  const track = (key, run) => {
    if (cache.has(key)) return cache.get(key);
    pending++;
    const p = run().finally(() => {
      pending--;
      queueMicrotask(flush);
    });
    cache.set(key, p);
    return p;
  };

  return {
    texture(id) {
      return track(id, async () => {
        if (await absent(id)) return null;
        const p = assetPaths(id, base);
        // ao.jpg fica no disco mas não é pedido: a sombra de contato vem do GTAO (evita 404 à toa)
        const [cor, normal, aspereza] = await Promise.all([p.cor, p.normal, p.aspereza].map((u) => settle(loadTexture(u))));
        if (!cor) {
          missing.add(id);
          return null;
        }
        return { map: prepare(cor, true), normalMap: prepare(normal, false), roughnessMap: prepare(aspereza, false), aoMap: null };
      });
    },
    sky() {
      return track("ceu", async () => {
        if (await absent("ceu")) return null;
        const [texture, json] = await Promise.all([settle(loadHdr(assetPaths("ceu", base).hdr)), info()]);
        if (!texture) {
          missing.add("ceu");
          return null;
        }
        texture.mapping = THREE.EquirectangularReflectionMapping;
        return { texture, sunAzimuthDeg: Number(json?.ceu?.sunAzimuthDeg) || 0 };
      });
    },
    trees() {
      return track("arvores", async () => {
        if (await absent("arvores")) return [];
        const models = await Promise.all(
          TREE_IDS.map(async (id) => {
            const { glb, gltf } = assetPaths(id, base);
            const heavy = (tris) => {
              notes.push(`${id}: ${tris.toLocaleString("pt-BR")} triângulos (limite ${MAX_TREE_TRIS} por árvore); usando a árvore simples`);
              return null;
            };
            let model = await settle(loadGltf(glb));
            if (!model) {
              // .gltf: confere pelo JSON antes de baixar o .bin (modelos fotogramétricos têm centenas de MB)
              const before = treeTriangles(await settle(loadJson(gltf)));
              if (before > MAX_TREE_TRIS) return heavy(before);
              model = await settle(loadGltf(gltf));
            }
            if (!model) return null;
            const tris = objectTriangles(model);
            return tris > MAX_TREE_TRIS ? heavy(tris) : model;
          }),
        );
        const found = models.filter(Boolean);
        if (!found.length) missing.add("arvores");
        return found;
      });
    },
    missing: () => [...missing],
  };
}

// Instância do app, com os carregadores do Three (baixados só quando o primeiro recurso é pedido).
let shared = null;
export function getAssetStore() {
  if (shared) return shared;
  const texLoader = new THREE.TextureLoader();
  const lazy = (load) => {
    let p = null;
    return () => (p ??= load());
  };
  const hdr = lazy(() => import("three/examples/jsm/loaders/HDRLoader.js").then((m) => new m.HDRLoader()));
  const gltf = lazy(() => import("three/examples/jsm/loaders/GLTFLoader.js").then((m) => new m.GLTFLoader()));
  shared = createAssetStore({
    // tudo conta para a tela de carregamento da abertura
    loadTexture: (url) => trackLoad(texLoader.loadAsync(url)),
    loadHdr: (url) => trackLoad(hdr().then((l) => l.loadAsync(url))),
    loadGltf: (url) => trackLoad(gltf().then((l) => l.loadAsync(url)).then((g) => g.scene)),
    loadJson: (url) => trackLoad(fetch(url).then((r) => (r.ok ? r.json() : null))), // página no lugar do JSON: json() falha e vira null
  });
  return shared;
}
