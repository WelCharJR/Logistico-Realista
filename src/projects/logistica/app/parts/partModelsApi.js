import { normalizeCode } from "../../domain/parts/partCode.js";
import { modelPath } from "../../domain/parts/partSource.js";

// Modelos de peças na nuvem: tabela part_models + depósito público part-models.
// Trocar o modelo de um código grava um arquivo novo (nome único) e apaga o antigo.
const BUCKET = "part-models";
const COLS = "code, path, unit, finish, color, size_bytes, updated_by, updated_at";

// Apagar arquivo: a falha não desfaz o cadastro, mas é avisada (arquivo órfão ocupa o depósito).
const removed = ({ error }) => {
  if (error) throw Object.assign(new Error("o arquivo antigo não pôde ser apagado do depósito"), { orphan: true });
};

const check = ({ data, error }) => {
  if (error) throw Object.assign(new Error(error.message), { status: error.statusCode ? Number(error.statusCode) : undefined });
  return data;
};

export function partModelsApi(sb) {
  const table = () => sb.from("part_models");
  const bucket = () => sb.storage.from(BUCKET);
  return {
    async list() {
      return check(await table().select(COLS).order("code"));
    },
    publicUrl(path) {
      return bucket().getPublicUrl(path).data.publicUrl;
    },
    async upload(file, { code, unit, finish, color }) {
      const key = normalizeCode(code);
      const previous = check(await table().select("path").eq("code", key).maybeSingle());
      const path = modelPath(key, file.name, Date.now());
      check(await bucket().upload(path, file, { contentType: file.type || "application/octet-stream", cacheControl: "31536000", upsert: false }));
      const row = { code: key, path, unit, finish: finish ?? "", color: color || null, size_bytes: file.size };
      let entry;
      try {
        entry = check(await table().upsert(row).select(COLS).single());
      } catch (err) {
        await bucket().remove([path]).catch(() => {});
        throw err;
      }
      if (previous?.path && previous.path !== path) {
        try {
          removed(await bucket().remove([previous.path]));
        } catch (err) {
          return { ...entry, warning: err.message };
        }
      }
      return entry;
    },
    async remove(code) {
      const key = normalizeCode(code);
      const row = check(await table().delete().eq("code", key).select("path").maybeSingle());
      if (row?.path) removed(await bucket().remove([row.path]));
    },
    // Espaço realmente ocupado no depósito (inclui arquivos que sobraram); só editores enxergam.
    async usage() {
      const files = check(await bucket().list("", { limit: 1000 }));
      return files.reduce((sum, f) => sum + (f.metadata?.size || 0), 0);
    },
  };
}
