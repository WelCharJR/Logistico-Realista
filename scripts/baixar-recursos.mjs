import { access, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lerZip } from './zipMinimo.mjs';

const TIPOS = new Set(['ambientcg', 'polyhaven-textura', 'hdri', 'polyhaven-modelo', 'glb-url']);
const INSTALADOS = 'recursos-instalados.json';

export function validarLista(lista) {
  if (!Array.isArray(lista)) throw new TypeError('A lista de recursos precisa ser um array');
  const ids = new Set();
  for (const item of lista) {
    if (!item || typeof item.id !== 'string' || !/^[a-z0-9-]+$/.test(item.id)) throw new Error('Id de recurso inválido');
    if (ids.has(item.id)) throw new Error(`Id repetido: ${item.id}`);
    ids.add(item.id);
    if (!TIPOS.has(item.tipo)) throw new Error(`Tipo desconhecido em ${item.id}: ${item.tipo}`);
    if (typeof item.fonte !== 'string' || !item.fonte.trim()) throw new Error(`Fonte ausente em ${item.id}`);
    if (item.licenca !== 'CC0') throw new Error(`Licença diferente de CC0 em ${item.id}`);
    if (item.tipo === 'glb-url' && !/^https:\/\/.+\.glb$/i.test(item.fonte)) throw new Error(`glb-url em ${item.id} precisa ser um endereço https terminado em .glb`);
    if (item.id === 'ceu' && (item.tipo !== 'hdri' || !Number.isFinite(item.sunAzimuthDeg))) {
      throw new Error('O recurso ceu precisa ser um HDRI com sunAzimuthDeg numérico');
    }
    if (item.sunAzimuthDeg !== undefined && (item.id !== 'ceu' || !Number.isFinite(item.sunAzimuthDeg))) {
      throw new Error(`sunAzimuthDeg inválido em ${item.id}`);
    }
  }
  return true;
}

export function nomeDestino(nome) {
  const file = basename(nome.replaceAll('\\', '/'));
  if (/_Color\.(?:jpe?g)$/i.test(file)) return 'cor.jpg';
  if (/_NormalGL\.(?:jpe?g)$/i.test(file)) return 'normal.jpg';
  if (/_Roughness\.(?:jpe?g)$/i.test(file)) return 'aspereza.jpg';
  // AmbientOcclusion fica no ZIP: o app não usa (a sombra de contato vem do GTAO)
  return null;
}

async function baixar(fetchFn, url, modo = 'buffer') {
  const response = await fetchFn(url);
  if (!response?.ok) throw new Error(`HTTP ${response?.status ?? 'sem resposta'} ao baixar ${url}`);
  return modo === 'json' ? response.json() : Buffer.from(await response.arrayBuffer());
}

async function existe(arquivo) {
  try {
    await access(arquivo);
    return true;
  } catch {
    return false;
  }
}

function caminhoSeguro(pasta, caminho) {
  if (typeof caminho !== 'string' || !caminho || isAbsolute(caminho)) throw new Error(`Caminho de recurso inválido: ${caminho}`);
  const destino = resolve(pasta, caminho);
  const dentro = relative(pasta, destino);
  if (dentro === '..' || dentro.startsWith(`..${sep}`) || isAbsolute(dentro)) throw new Error(`Caminho fora da pasta de recursos: ${caminho}`);
  return destino;
}

async function gltfCompleto(diretorio) {
  const arquivo = join(diretorio, 'arvore.gltf');
  if (!(await existe(arquivo))) return false;
  try {
    const gltf = JSON.parse(await readFile(arquivo, 'utf8'));
    const uris = [...(gltf.buffers ?? []), ...(gltf.images ?? [])].map(({ uri }) => uri).filter(uri => uri && !uri.startsWith('data:'));
    return (await Promise.all(uris.map(uri => existe(caminhoSeguro(diretorio, decodeURIComponent(uri))))).then(results => results.every(Boolean)));
  } catch {
    return false;
  }
}

async function recursoCompleto(item, pasta) {
  const destino = join(pasta, item.id);
  if (item.tipo === 'ambientcg' || item.tipo === 'polyhaven-textura') {
    return Promise.all(['cor.jpg', 'normal.jpg', 'aspereza.jpg'].map(file => existe(join(destino, file))))
      .then(results => results.every(Boolean));
  }
  if (item.tipo === 'hdri') return existe(join(destino, 'ceu.hdr'));
  if (item.tipo === 'glb-url') return existe(join(destino, 'arvore.glb'));
  return gltfCompleto(destino);
}

// Arquivos que cada tipo deixa na pasta (o glTF do Poly Haven traz uma lista variável: não limpa).
const ARQUIVOS = {
  ambientcg: ['cor.jpg', 'normal.jpg', 'aspereza.jpg', 'ao.jpg'], // ao.jpg: não baixa mais, mas não apaga o de antes
  'polyhaven-textura': ['cor.jpg', 'normal.jpg', 'aspereza.jpg'],
  hdri: ['ceu.hdr'],
  'glb-url': ['arvore.glb'],
};
async function limparSobras(item, pasta) {
  const proprios = ARQUIVOS[item.tipo];
  if (!proprios) return;
  const destino = join(pasta, item.id);
  for (const nome of await readdir(destino)) if (!proprios.includes(nome)) await rm(join(destino, nome), APAGAR);
}

// No Windows um arquivo recém-apagado ou renomeado pode ficar alguns ms "pendente" na pasta
// (antivírus, indexador) e apagar a pasta dá ENOTEMPTY/EBUSY: o rm tenta de novo nesses casos.
const APAGAR = { recursive: true, force: true, maxRetries: 10, retryDelay: 50 };

async function gravar(arquivo, dados) {
  await mkdir(dirname(arquivo), { recursive: true });
  await writeFile(arquivo, dados);
}

async function instalar(item, pasta, fetchFn) {
  const destino = join(pasta, item.id);
  if (item.tipo === 'ambientcg') {
    const zipUrl = `https://ambientcg.com/get?file=${encodeURIComponent(item.fonte + '_2K-JPG.zip')}`;
    const entries = lerZip(await baixar(fetchFn, zipUrl));
    const maps = entries.flatMap(({ nome, dados }) => {
      const target = nomeDestino(nome);
      return target ? [[target, dados]] : [];
    });
    if (!maps.some(([name]) => name === 'cor.jpg')) throw new Error('O ZIP não contém mapa Color');
    if (!maps.some(([name]) => name === 'normal.jpg') || !maps.some(([name]) => name === 'aspereza.jpg')) {
      throw new Error('O ZIP não contém mapas NormalGL e Roughness');
    }
    await Promise.all(maps.map(([name, data]) => gravar(join(destino, name), data)));
    return;
  }

  if (item.tipo === 'polyhaven-textura') {
    // textura do Poly Haven em JPG 2K: Diffuse, normal OpenGL e Rough viram cor, normal e aspereza
    const files = await baixar(fetchFn, `https://api.polyhaven.com/files/${encodeURIComponent(item.fonte)}`, 'json');
    const mapas = [['Diffuse', 'cor.jpg'], ['nor_gl', 'normal.jpg'], ['Rough', 'aspereza.jpg']];
    for (const [chave, nome] of mapas) {
      const url = files?.[chave]?.['2k']?.jpg?.url;
      if (!url) throw new Error(`Textura ${item.fonte} sem ${chave} em 2K JPG`);
      await gravar(join(destino, nome), await baixar(fetchFn, url));
    }
    return;
  }

  if (item.tipo === 'glb-url') {
    // modelo .glb pronto (ex.: árvores low-poly CC0 no GitHub, com o commit fixado na URL)
    await gravar(join(destino, 'arvore.glb'), await baixar(fetchFn, item.fonte));
    return;
  }

  const files = await baixar(fetchFn, `https://api.polyhaven.com/files/${encodeURIComponent(item.fonte)}`, 'json');
  if (item.tipo === 'hdri') {
    const url = files.hdr?.['4k']?.hdr?.url ?? files.hdri?.['4k']?.hdr?.url;
    if (!url) throw new Error('A API do Poly Haven não forneceu HDRI 4K');
    await gravar(join(destino, 'ceu.hdr'), await baixar(fetchFn, url));
    return;
  }

  const model = files.gltf?.['2k']?.gltf;
  if (!model?.url) throw new Error('A API do Poly Haven não forneceu glTF 2K');
  const includes = model.include ?? files.include ?? {};
  const paths = Object.entries(includes);
  const main = await baixar(fetchFn, model.url);
  const external = await Promise.all(paths.map(async ([path, file]) => [path, await baixar(fetchFn, file.url)]));
  const gltf = JSON.parse(main.toString('utf8'));
  const modelDir = destino;
  for (const [path] of external) caminhoSeguro(modelDir, path);
  const uris = [...(gltf.buffers ?? []), ...(gltf.images ?? [])].map(({ uri }) => uri).filter(uri => uri && !uri.startsWith('data:'));
  for (const uri of uris) {
    const target = caminhoSeguro(modelDir, decodeURIComponent(uri));
    const rel = relative(modelDir, target).replaceAll(sep, '/');
    if (!includes[rel] && !includes[uri]) throw new Error(`Arquivo ausente no include do glTF: ${uri}`);
  }
  await gravar(join(modelDir, 'arvore.gltf'), main);
  await Promise.all(external.map(([path, data]) => gravar(caminhoSeguro(modelDir, path), data)));
}

async function lerInstalados(pasta) {
  try {
    return JSON.parse(await readFile(join(pasta, INSTALADOS), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    return {};
  }
}

export async function baixarTudo(lista, { pasta, fetch: fetchFn = globalThis.fetch } = {}) {
  validarLista(lista);
  if (!pasta) throw new TypeError('Informe a pasta de destino');
  if (typeof fetchFn !== 'function') throw new TypeError('Informe uma função fetch');
  await mkdir(pasta, { recursive: true });
  const result = { baixados: [], pulados: [], falhas: [] };
  const instalados = await lerInstalados(pasta);

  for (const item of lista) {
    try {
      // a fonte trocada no recursos.json conta como recurso novo (os arquivos antigos são de outra coisa)
      const mesmaFonte = instalados[item.id]?.fonte === item.fonte;
      if (mesmaFonte && (await recursoCompleto(item, pasta))) {
        await limparSobras(item, pasta);
        result.pulados.push(item.id);
      } else {
        // baixa numa pasta temporária e só troca no fim: se falhar, o recurso antigo continua; se der
        // certo, entra limpo (sem sobras de outra fonte, como o .bin de um glTF antigo)
        const tmp = join(pasta, `.tmp-${item.id}`);
        await rm(tmp, APAGAR);
        try {
          await instalar(item, tmp, fetchFn);
          await rm(join(pasta, item.id), APAGAR);
          await rename(join(tmp, item.id), join(pasta, item.id));
        } catch (error) {
          // falhou: a versão anterior segue no manifesto só se os arquivos dela estão inteiros
          if (instalados[item.id] && !(await recursoCompleto(item, pasta))) delete instalados[item.id];
          throw error;
        } finally {
          await rm(tmp, APAGAR);
        }
        result.baixados.push(item.id);
      }
      instalados[item.id] = {
        fonte: item.fonte,
        licenca: item.licenca,
        ...(item.sunAzimuthDeg !== undefined ? { sunAzimuthDeg: item.sunAzimuthDeg } : {}),
      };
    } catch (error) {
      result.falhas.push({ id: item.id, erro: error.message });
    }
  }

  // recurso que saiu do recursos.json: a pasta dele some (só as que este instalador criou)
  const ids = new Set(lista.map((item) => item.id));
  for (const id of Object.keys(instalados)) {
    if (ids.has(id)) continue;
    if (!/^[a-z0-9-]+$/.test(id)) continue; // só nomes de recurso; nunca a pasta inteira
    await rm(caminhoSeguro(pasta, id), APAGAR);
    delete instalados[id];
  }

  const tmp = join(pasta, `${INSTALADOS}.tmp`);
  await writeFile(tmp, `${JSON.stringify(instalados, null, 2)}\n`);
  await rename(tmp, join(pasta, INSTALADOS));
  return result;
}

async function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const lista = JSON.parse(await readFile(join(root, 'recursos.json'), 'utf8'));
  const result = await baixarTudo(lista, { pasta: join(root, 'public', 'recursos') });
  for (const item of lista) {
    const falha = result.falhas.find(({ id }) => id === item.id);
    const status = falha ? `falhou: ${falha.erro}` : result.baixados.includes(item.id) ? 'baixado' : 'pulado';
    console.log(`${item.id}: ${status}`);
  }
  if (result.falhas.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();

export { main };

