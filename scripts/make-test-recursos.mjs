// Gera recursos de TESTE em public/recursos/ (mesmo contrato do `npm run recursos`), sem internet:
// texturas de ruído (PNG gravado com nome .jpg — o navegador identifica pelo conteúdo), um céu .hdr
// pequeno com sol e uma árvore glTF simples. Só para verificar o caminho com recursos.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join } from "node:path";

const OUT = process.argv[2] ?? "public/recursos";

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf) => {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
export function png(size, pixel) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) raw.set(pixel(x, y), y * (size * 3 + 1) + 1 + x * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const BASE = { grama: [110, 150, 80], asfalto: [80, 82, 86], "asfalto-pista": [95, 97, 100], concreto: [190, 190, 185], terra: [170, 120, 80], telhado: [200, 204, 210], parede: [215, 218, 222], plantacao: [150, 160, 100] };

function texture(id, [r, g, b]) {
  const dir = join(OUT, id);
  mkdirSync(dir, { recursive: true });
  const n = (v) => Math.max(0, Math.min(255, Math.round(v)));
  writeFileSync(join(dir, "cor.jpg"), png(256, (x, y) => {
    const k = 0.75 + rnd() * 0.5 + 0.1 * Math.sin(x / 9) * Math.cos(y / 13);
    return [n(r * k), n(g * k), n(b * k)];
  }));
  writeFileSync(join(dir, "normal.jpg"), png(256, () => [n(128 + (rnd() - 0.5) * 40), n(128 + (rnd() - 0.5) * 40), 255]));
  writeFileSync(join(dir, "aspereza.jpg"), png(256, () => { const v = n(170 + rnd() * 70); return [v, v, v]; }));
}

// Céu RGBE 64×32, sem compressão RLE: azul em cima, claro no horizonte, sol em u=0.5 (azimute 0).
function hdr() {
  const w = 64, h = 32;
  const px = Buffer.alloc(w * h * 4);
  const rgbe = (r, g, b) => {
    const m = Math.max(r, g, b);
    if (m < 1e-32) return [0, 0, 0, 0];
    const e = Math.ceil(Math.log2(m));
    const f = 256 / 2 ** e;
    return [Math.min(255, r * f), Math.min(255, g * f), Math.min(255, b * f), e + 128];
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = y / (h - 1);
    let c = t < 0.5 ? [0.35 + t, 0.55 + t * 0.6, 0.95] : [0.45, 0.42, 0.36];
    if (Math.hypot(x - w / 2, y - h * 0.3) < 1.5) c = [60, 55, 45];
    px.set(rgbe(...c).map(Math.floor), (y * w + x) * 4);
  }
  const head = Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`);
  mkdirSync(join(OUT, "ceu"), { recursive: true });
  writeFileSync(join(OUT, "ceu", "ceu.hdr"), Buffer.concat([head, px]));
}

// Árvore glTF: tronco (caixa) e copa (octaedro), dois materiais, buffer embutido em base64.
function tree(id, crownColor) {
  const box = (sx, sy, sz, cy) => {
    const p = [];
    for (const [x, y, z] of [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]]) p.push(x * sx, y * sy + cy, z * sz);
    return { p, i: [0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6, 4, 0, 3, 4, 3, 7, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 4, 5, 1, 4, 1, 0] };
  };
  const octa = (r, cy) => ({ p: [r, cy, 0, -r, cy, 0, 0, cy + r * 1.3, 0, 0, cy - r * 1.3, 0, 0, cy, r, 0, cy, -r], i: [0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 4, 3, 0, 1, 3, 4, 5, 3, 1, 0, 3, 5] });
  const parts = [box(0.2, 1.2, 0.2, 1.2), octa(2.5, 4.2)];
  const bufs = [], accessors = [], views = [], meshes = [];
  let off = 0;
  parts.forEach((part, k) => {
    const pos = Buffer.from(new Float32Array(part.p).buffer);
    const idx = Buffer.from(new Uint16Array(part.i).buffer);
    const min = [0, 1, 2].map((a) => Math.min(...part.p.filter((_, j) => j % 3 === a)));
    const max = [0, 1, 2].map((a) => Math.max(...part.p.filter((_, j) => j % 3 === a)));
    views.push({ buffer: 0, byteOffset: off, byteLength: pos.length }); off += pos.length;
    views.push({ buffer: 0, byteOffset: off, byteLength: idx.length }); off += idx.length;
    if (off % 4) { bufs.push(pos, idx, Buffer.alloc(4 - (off % 4))); off += 4 - (off % 4); } else bufs.push(pos, idx);
    accessors.push({ bufferView: views.length - 2, componentType: 5126, count: part.p.length / 3, type: "VEC3", min, max });
    accessors.push({ bufferView: views.length - 1, componentType: 5123, count: part.i.length, type: "SCALAR" });
    meshes.push({ attributes: { POSITION: accessors.length - 2 }, indices: accessors.length - 1, material: k });
  });
  const bin = Buffer.concat(bufs);
  const gltf = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: meshes }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.4, 0.3, 0.2, 1], metallicFactor: 0 } }, { pbrMetallicRoughness: { baseColorFactor: [...crownColor, 1], metallicFactor: 0 } }],
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: bin.length, uri: `data:application/octet-stream;base64,${bin.toString("base64")}` }],
  };
  mkdirSync(join(OUT, id), { recursive: true });
  writeFileSync(join(OUT, id, "arvore.gltf"), JSON.stringify(gltf));
}

for (const [id, c] of Object.entries(BASE)) texture(id, c);
hdr();
tree("arvore-1", [0.25, 0.45, 0.18]);
tree("arvore-2", [0.32, 0.5, 0.2]);
const info = Object.fromEntries([...Object.keys(BASE), "arvore-1", "arvore-2"].map((id) => [id, { fonte: "teste", licenca: "CC0" }]));
info.ceu = { fonte: "teste", licenca: "CC0", sunAzimuthDeg: 0 };
writeFileSync(join(OUT, "recursos-instalados.json"), JSON.stringify(info, null, 2));
console.log(`Recursos de teste gravados em ${OUT}`);
