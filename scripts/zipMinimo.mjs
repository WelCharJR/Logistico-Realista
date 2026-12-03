import { inflateRawSync } from 'node:zlib';

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

export function lerZip(buffer) {
  const zip = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const min = Math.max(0, zip.length - 22 - 0xffff);
  let end = -1;
  for (let i = zip.length - 22; i >= min; i--) {
    if (zip.readUInt32LE(i) === EOCD) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('ZIP inválido: diretório central ausente');

  const count = zip.readUInt16LE(end + 10);
  let cursor = zip.readUInt32LE(end + 16);
  const entries = [];
  for (let i = 0; i < count; i++) {
    if (zip.readUInt32LE(cursor) !== CENTRAL) throw new Error('ZIP inválido: entrada central ausente');
    const method = zip.readUInt16LE(cursor + 10);
    const compressedSize = zip.readUInt32LE(cursor + 20);
    const size = zip.readUInt32LE(cursor + 24);
    const nameLength = zip.readUInt16LE(cursor + 28);
    const extraLength = zip.readUInt16LE(cursor + 30);
    const commentLength = zip.readUInt16LE(cursor + 32);
    const localOffset = zip.readUInt32LE(cursor + 42);
    const nome = zip.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8').replaceAll('\\', '/');
    cursor += 46 + nameLength + extraLength + commentLength;

    if (!nome || nome.endsWith('/')) continue;
    if (zip.readUInt32LE(localOffset) !== LOCAL) throw new Error(`ZIP inválido: cabeçalho local ausente para ${nome}`);
    const localNameLength = zip.readUInt16LE(localOffset + 26);
    const localExtraLength = zip.readUInt16LE(localOffset + 28);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const packed = zip.subarray(dataOffset, dataOffset + compressedSize);
    let dados;
    if (method === 0) dados = Buffer.from(packed);
    else if (method === 8) dados = inflateRawSync(packed);
    else throw new Error(`Método ZIP não suportado (${method}): ${nome}`);
    if (dados.length !== size) throw new Error(`Tamanho inválido no ZIP: ${nome}`);
    entries.push({ nome, dados });
  }
  return entries;
}

