import { normalizeCode } from "../../domain/parts/partCode.js";
import { modelPath } from "../../domain/parts/partSource.js";

// Modelos de peças na nuvem: tabela part_models + depósito público part-models.
// Trocar o modelo de um código grava um arquivo novo (nome único) e apaga o antigo.
const BUCKET = "part-models";
const COLS = "code, path, unit, finish, color, size_bytes, updated_by, updated_at";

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
        await bucket().remove([path]);
        throw err;
      }
      if (previous?.path && previous.path !== path) await bucket().remove([previous.path]);
      return entry;
    },
    async remove(code) {
      const key = normalizeCode(code);
      const row = check(await table().delete().eq("code", key).select("path").maybeSingle());
      if (row?.path) await bucket().remove([row.path]);
    },
  };
}
