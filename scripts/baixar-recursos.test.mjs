import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { baixarTudo, nomeDestino, validarLista } from './baixar-recursos.mjs';
import { lerZip } from './zipMinimo.mjs';

const response = (body, json = false) => ({
  ok: true,
  json: async () => body,
  arrayBuffer: async () => Buffer.from(json ? JSON.stringify(body) : body),
});

function zip(files) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const [name, raw, method = 0] of files) {
    const filename = Buffer.from(name);
    const data = method === 8 ? deflateRawSync(raw) : raw;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(filename.length, 26);
    locals.push(local, filename, data);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(method, 10);
    dir.writeUInt32LE(data.length, 20);
    dir.writeUInt32LE(raw.length, 24);
    dir.writeUInt16LE(filename.length, 28);
    dir.writeUInt32LE(offset, 42);
    central.push(dir, filename);
    offset += local.length + filename.length + data.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

// No Windows um arquivo apagado pode aparecer por alguns ms como "NOME.tmp" (antivírus/indexador)
// e some sozinho: a listagem da pasta é conferida até 1 s, até ficar sem esse resto.
async function listaFica(pasta, filtro = () => true, ms = 1000) {
  const { readdir } = await import('node:fs/promises');
  const fim = Date.now() + ms;
  for (;;) {
    const nomes = (await readdir(pasta)).filter(filtro);
    if (!nomes.some((n) => /\.tmp$/i.test(n)) || Date.now() > fim) return nomes;
    await new Promise((r) => setTimeout(r, 25));
  }
}

test('validarLista valida a lista real e rejeita ids e metadados inválidos', () => {
  const lista = JSON.parse(readFileSync(new URL('../recursos.json', import.meta.url)));
  assert.equal(validarLista(lista), true);
  assert.throws(() => validarLista([{ id: 'a', tipo: 'ambientcg', fonte: 'A', licenca: 'CC0' }, { id: 'a', tipo: 'ambientcg', fonte: 'B', licenca: 'CC0' }]));
  assert.throws(() => validarLista([{ id: 'a', tipo: 'outro', fonte: 'A', licenca: 'CC0' }]));
  assert.throws(() => validarLista([{ id: 'a', tipo: 'ambientcg', fonte: 'A', licenca: 'CC-BY' }]));
  assert.throws(() => validarLista([{ id: 'ceu', tipo: 'hdri', fonte: 'sky', licenca: 'CC0' }]));
});

test('nomeDestino mapeia apenas mapas PBR reconhecidos', () => {
  assert.equal(nomeDestino('Grass001_2K-JPG_NormalGL.jpg'), 'normal.jpg');
  assert.equal(nomeDestino('Grass001_2K-JPG_Color.jpg'), 'cor.jpg');
  assert.equal(nomeDestino('Grass001_2K-JPG_Roughness.jpg'), 'aspereza.jpg');
  assert.equal(nomeDestino('Grass001_2K-JPG_AmbientOcclusion.jpg'), null, 'o app não usa o ao (a sombra de contato vem do GTAO)');
  assert.equal(nomeDestino('Grass001_2K-JPG_Displacement.jpg'), null);
});

test('lerZip lê entradas guardadas e deflate pelo diretório central', () => {
  const packed = zip([
    ['guardado.txt', Buffer.from('plain')],
    ['pasta/comprimido.txt', Buffer.from('compressed'), 8],
  ]);
  assert.deepEqual(lerZip(packed), [
    { nome: 'guardado.txt', dados: Buffer.from('plain') },
    { nome: 'pasta/comprimido.txt', dados: Buffer.from('compressed') },
  ]);
});

test('baixarTudo instala texturas, HDRI e glTF uma vez, depois pula', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'recursos-'));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }));
  const lista = [
    { id: 'grama', tipo: 'ambientcg', fonte: 'Grass001', licenca: 'CC0' },
    { id: 'ceu', tipo: 'hdri', fonte: 'autumn_meadow', licenca: 'CC0', sunAzimuthDeg: 40 },
    { id: 'arvore-1', tipo: 'polyhaven-modelo', fonte: 'jacaranda_tree', licenca: 'CC0' },
  ];
  const gltf = JSON.stringify({ buffers: [{ uri: 'texturas/tree.bin' }], images: [{ uri: 'texturas/folhas.jpg' }] });
  const zipBuffer = zip([
    ['Grass001_2K-JPG_Color.jpg', Buffer.from('cor')],
    ['Grass001_2K-JPG_NormalGL.jpg', Buffer.from('normal'), 8],
    ['Grass001_2K-JPG_Roughness.jpg', Buffer.from('rough')],
    ['Grass001_2K-JPG_AmbientOcclusion.jpg', Buffer.from('ao')],
  ]);
  const api = {
    hdr: { '4k': { hdr: { url: 'https://assets/ceu.hdr' } } },
    gltf: { '2k': { gltf: {
      url: 'https://assets/tree.gltf',
      include: { 'texturas/tree.bin': { url: 'https://assets/tree.bin' }, 'texturas/folhas.jpg': { url: 'https://assets/folhas.jpg' } },
    } } },
  };
  let calls = 0;
  const fetch = async (url) => {
    calls++;
    if (url.includes('ambientcg.com')) return response(zipBuffer);
    if (url.includes('/files/autumn_meadow') || url.includes('/files/jacaranda_tree')) return response(api, true);
    if (url.endsWith('.hdr')) return response(Buffer.from('hdr'));
    if (url.endsWith('tree.gltf')) return response(Buffer.from(gltf));
    if (url.endsWith('tree.bin')) return response(Buffer.from('buffer'));
    if (url.endsWith('folhas.jpg')) return response(Buffer.from('image'));
    throw new Error('URL inesperada: ' + url);
  };
  const primeira = await baixarTudo(lista, { pasta, fetch });
  assert.deepEqual(primeira, { baixados: ['grama', 'ceu', 'arvore-1'], pulados: [], falhas: [] });
  const instalados = JSON.parse(await readFile(join(pasta, 'recursos-instalados.json'), 'utf8'));
  assert.deepEqual(instalados, {
    grama: { fonte: 'Grass001', licenca: 'CC0' },
    ceu: { fonte: 'autumn_meadow', licenca: 'CC0', sunAzimuthDeg: 40 },
    'arvore-1': { fonte: 'jacaranda_tree', licenca: 'CC0' },
  });
  assert.equal((await readFile(join(pasta, 'grama', 'cor.jpg'), 'utf8')), 'cor');
  assert.equal((await readFile(join(pasta, 'arvore-1', 'texturas', 'folhas.jpg'), 'utf8')), 'image');
  const callsAfterInstall = calls;
  const segunda = await baixarTudo(lista, { pasta, fetch });
  assert.deepEqual(segunda, { baixados: [], pulados: ['grama', 'ceu', 'arvore-1'], falhas: [] });
  assert.equal(calls, callsAfterInstall);
});

test('uma falha de download não impede os outros recursos', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'recursos-parcial-'));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }));
  const lista = [
    { id: 'falha', tipo: 'ambientcg', fonte: 'Missing001', licenca: 'CC0' },
    { id: 'ceu', tipo: 'hdri', fonte: 'autumn_meadow', licenca: 'CC0', sunAzimuthDeg: 40 },
  ];
  const fetch = async (url) => {
    if (url.includes('ambientcg.com')) throw new Error('offline');
    if (url.includes('/files/autumn_meadow')) return response({ hdr: { '4k': { hdr: { url: 'https://assets/ceu.hdr' } } } }, true);
    return response(Buffer.from('hdr'));
  };
  const result = await baixarTudo(lista, { pasta, fetch });
  assert.deepEqual(result, { baixados: ['ceu'], pulados: [], falhas: [{ id: 'falha', erro: 'offline' }] });
  assert.equal((await readFile(join(pasta, 'ceu', 'ceu.hdr'), 'utf8')), 'hdr');
});


test('glb-url: baixa um .glb direto (árvores low-poly) para arvore-N/arvore.glb, uma vez', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'recursos-glb-'));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }));
  const glb = Buffer.from('glTF-falso');
  const pedidos = [];
  const fetch = async (url) => (pedidos.push(url), response(glb));
  const lista = [{ id: 'arvore-1', tipo: 'glb-url', fonte: 'https://raw.githubusercontent.com/x/y/abc/arvore.glb', licenca: 'CC0' }];
  assert.equal(validarLista(lista), true);
  const r1 = await baixarTudo(lista, { pasta, fetch });
  assert.deepEqual(r1.baixados, ['arvore-1']);
  assert.deepEqual(pedidos, ['https://raw.githubusercontent.com/x/y/abc/arvore.glb']);
  assert.deepEqual(await readFile(join(pasta, 'arvore-1', 'arvore.glb')), glb);
  const r2 = await baixarTudo(lista, { pasta, fetch });
  assert.deepEqual(r2.pulados, ['arvore-1']);
  assert.equal(pedidos.length, 1);
  assert.throws(() => validarLista([{ id: 'arvore-1', tipo: 'glb-url', fonte: 'http://inseguro/a.glb', licenca: 'CC0' }]), /https/);
});

test('polyhaven-textura: baixa cor, normal e aspereza em 2K e troca quando a fonte muda', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'recursos-ph-'));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }));
  const files = (nome) => ({
    Diffuse: { '2k': { jpg: { url: `https://dl.polyhaven.org/${nome}_diff_2k.jpg` } } },
    nor_gl: { '2k': { jpg: { url: `https://dl.polyhaven.org/${nome}_nor_gl_2k.jpg` } } },
    Rough: { '2k': { jpg: { url: `https://dl.polyhaven.org/${nome}_rough_2k.jpg` } } },
  });
  const pedidos = [];
  const fetch = async (url) => {
    pedidos.push(url);
    const m = url.match(/files\/(.+)$/);
    return m ? response(files(m[1]), true) : response(Buffer.from(url));
  };
  const item = (fonte) => [{ id: 'telhado', tipo: 'polyhaven-textura', fonte, licenca: 'CC0' }];
  assert.equal(validarLista(item('corrugated_iron_02')), true);
  const r1 = await baixarTudo(item('corrugated_iron_02'), { pasta, fetch });
  assert.deepEqual(r1.baixados, ['telhado']);
  assert.equal(String(await readFile(join(pasta, 'telhado', 'cor.jpg'))), 'https://dl.polyhaven.org/corrugated_iron_02_diff_2k.jpg');
  assert.equal(String(await readFile(join(pasta, 'telhado', 'normal.jpg'))), 'https://dl.polyhaven.org/corrugated_iron_02_nor_gl_2k.jpg');
  assert.equal(String(await readFile(join(pasta, 'telhado', 'aspereza.jpg'))), 'https://dl.polyhaven.org/corrugated_iron_02_rough_2k.jpg');
  const r2 = await baixarTudo(item('corrugated_iron_02'), { pasta, fetch });
  assert.deepEqual(r2.pulados, ['telhado']);
  const r3 = await baixarTudo(item('outra_textura'), { pasta, fetch });
  assert.deepEqual(r3.baixados, ['telhado'], 'fonte trocada no recursos.json: baixa de novo');
  assert.equal(String(await readFile(join(pasta, 'telhado', 'cor.jpg'))), 'https://dl.polyhaven.org/outra_textura_diff_2k.jpg');
});

test('fonte trocada ou recurso tirado da lista: os arquivos antigos saem da pasta', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'recursos-sobra-'));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }));
  const { writeFile, mkdir, readdir } = await import('node:fs/promises');
  const fetch = async () => response(Buffer.from('glb'));
  const glb = (id, n) => ({ id, tipo: 'glb-url', fonte: `https://x.test/${n}.glb`, licenca: 'CC0' });
  await baixarTudo([glb('arvore-1', 'a'), glb('arvore-9', 'z')], { pasta, fetch });
  // sobra de uma tentativa antiga (outra fonte) na mesma pasta
  await mkdir(join(pasta, 'arvore-1'), { recursive: true });
  await writeFile(join(pasta, 'arvore-1', 'jacaranda_tree.bin'), Buffer.alloc(10));
  await baixarTudo([glb('arvore-1', 'b')], { pasta, fetch });
  assert.deepEqual(await listaFica(join(pasta, 'arvore-1')), ['arvore.glb']);
  assert.ok(!(await readdir(pasta)).includes('arvore-9'), 'arvore-9 saiu da lista: a pasta dela some');
  assert.ok(!JSON.parse(await readFile(join(pasta, 'recursos-instalados.json'), 'utf8'))['arvore-9']);
});

test('recurso já instalado (pulado) também perde arquivos que não são dele', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'recursos-pulado-'));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }));
  const { writeFile } = await import('node:fs/promises');
  const fetch = async () => response(Buffer.from('glb'));
  const lista = [{ id: 'arvore-1', tipo: 'glb-url', fonte: 'https://x.test/a.glb', licenca: 'CC0' }];
  await baixarTudo(lista, { pasta, fetch });
  await writeFile(join(pasta, 'arvore-1', 'jacaranda_tree.bin'), Buffer.alloc(10));
  const r = await baixarTudo(lista, { pasta, fetch });
  assert.deepEqual(r.pulados, ['arvore-1']);
  assert.deepEqual(await listaFica(join(pasta, 'arvore-1')), ['arvore.glb']);
});

test('fonte trocada e download falhou: o recurso antigo continua funcionando', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'recursos-falha-'));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }));
  const ok = async () => response(Buffer.from('glb-velho'));
  await baixarTudo([{ id: 'arvore-1', tipo: 'glb-url', fonte: 'https://x.test/a.glb', licenca: 'CC0' }], { pasta, fetch: ok });
  const falha = async () => ({ ok: false, status: 503 });
  const r = await baixarTudo([{ id: 'arvore-1', tipo: 'glb-url', fonte: 'https://x.test/b.glb', licenca: 'CC0' }], { pasta, fetch: falha });
  assert.equal(r.falhas.length, 1);
  assert.equal(String(await readFile(join(pasta, 'arvore-1', 'arvore.glb'))), 'glb-velho');
  const manifesto = JSON.parse(await readFile(join(pasta, 'recursos-instalados.json'), 'utf8'));
  assert.equal(manifesto['arvore-1']?.fonte, 'https://x.test/a.glb', 'o app continua achando a versão antiga');
  assert.deepEqual(await listaFica(pasta, (n) => n.includes('.tmp')), [], 'sem pasta temporária sobrando');
});

test('ambientcg não extrai mais o ao.jpg, mas mantém o que já estava na pasta', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'recursos-ao-'));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }));
  const z = zip([['x_Color.jpg', Buffer.from('c')], ['x_NormalGL.jpg', Buffer.from('n')], ['x_Roughness.jpg', Buffer.from('r')], ['x_AmbientOcclusion.jpg', Buffer.from('a')]]);
  const fetch = async () => response(z);
  const lista = [{ id: 'piso', tipo: 'ambientcg', fonte: 'Concrete034', licenca: 'CC0' }];
  await baixarTudo(lista, { pasta, fetch });
  const { readdir, writeFile } = await import('node:fs/promises');
  assert.ok(!(await readdir(join(pasta, 'piso'))).includes('ao.jpg'), 'não extraído');
  await writeFile(join(pasta, 'piso', 'ao.jpg'), 'antigo');
  await baixarTudo(lista, { pasta, fetch });
  assert.ok((await readdir(join(pasta, 'piso'))).includes('ao.jpg'), 'o de uma instalação antiga não é apagado');
});
