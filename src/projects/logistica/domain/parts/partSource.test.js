import test from "node:test";
import assert from "node:assert/strict";
import { UPLOAD, choosePartSource, describeLoadError, findEntry, modelPath, modelSize, validateUpload } from "./partSource.js";

const MB = 1024 * 1024;

test("limites do cadastro: 5 MB por arquivo e 950 MB no total", () => {
  assert.deepEqual(UPLOAD, { maxBytes: 5 * MB, totalMax: 950 * MB });
});

test("só GLB ou STL, até 5 MB, sem passar do total", () => {
  assert.equal(validateUpload({ name: "peca.step", size: 1000 }, 0), "format");
  assert.equal(validateUpload({ name: "PECA.GLB", size: 1000 }, 0), null);
  assert.equal(validateUpload({ name: "peca.stl", size: 6 * MB }, 0), "tooBig");
  assert.equal(validateUpload({ name: "peca.stl", size: 2 * MB }, 949 * MB), "full");
  assert.equal(validateUpload({ name: "peca.stl", size: 0 }, 0), "empty");
});

test("modelo cadastrado vence a norma; sem cadastro usa a norma; código desconhecido não tem modelo", () => {
  const entries = [{ code: "AN960-10", path: "AN960-10-1.stl" }];
  assert.equal(choosePartSource("an960 -10", entries).source, "upload");
  const norm = choosePartSource("AN960-416", entries);
  assert.equal(norm.source, "norm");
  assert.equal(norm.spec.kind, "washer");
  assert.deepEqual(choosePartSource("XYZ", entries), { source: "none", reason: "unknown" });
  const size = choosePartSource("AN960-999", []);
  assert.equal(size.reason, "unknownSize");
  assert.equal(size.family, "AN960");
});

test("o cadastro também vale para peças fora da norma (código livre)", () => {
  assert.equal(choosePartSource("SUPORTE-XPTO-7", [{ code: "SUPORTE-XPTO-7" }]).source, "upload");
  assert.equal(findEntry("suporte-xpto-7", [{ code: "SUPORTE-XPTO-7" }]).code, "SUPORTE-XPTO-7");
});

test("erro ao carregar: 404 = sumiu da nuvem; sem rede = ainda não baixado; resto = arquivo com defeito", () => {
  assert.equal(describeLoadError({ status: 404 }, true), "missing");
  assert.equal(describeLoadError({ status: 400 }, true), "missing");
  assert.equal(describeLoadError(new TypeError("Failed to fetch"), false), "offlineNotDownloaded");
  assert.equal(describeLoadError(new Error("bad glb"), true), "broken");
});

test("tamanho do modelo: unidade m vira mm; medida absurda é suspeita", () => {
  assert.deepEqual(modelSize([0.01, 0.002, 0.003], "m"), { mm: [10, 2, 3], suspicious: false });
  assert.equal(modelSize([0.006, 0.001, 0.001], "mm").suspicious, true);
  assert.equal(modelSize([2500, 10, 10], "mm").suspicious, true);
});

test("caminho do arquivo no depósito: código + carimbo + extensão", () => {
  assert.equal(modelPath("AN960/10 x", "Peça.GLB", 123), "AN960-10X-123.glb");
});

test("lista de modelos guardada no aparelho (para abrir sem internet)", async () => {
  const { MODELS_KEY, loadCachedModels, saveCachedModels } = await import("./partSource.js");
  const m = new Map();
  const s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.equal(MODELS_KEY, "logistico:part-models");
  assert.deepEqual(loadCachedModels(s), []);
  saveCachedModels(s, [{ code: "A", path: "A-1.glb", unit: "mm", size_bytes: 10 }]);
  assert.equal(loadCachedModels(s)[0].code, "A");
  m.set(MODELS_KEY, "{lixo");
  assert.deepEqual(loadCachedModels(s), []);
  assert.deepEqual(loadCachedModels({ getItem() { throw new Error(); } }), []);
});

test("textos dos estados da janela", async () => {
  const { statusText } = await import("./partSource.js");
  assert.equal(statusText("unknown"), "Não há modelo para este código.");
  assert.equal(statusText("unknownSize", { label: "Arruela plana AN960" }), "A família Arruela plana AN960 é conhecida, mas este tamanho não está na tabela.");
  assert.equal(statusText("offlineNotDownloaded"), "Sem conexão com a nuvem: o modelo cadastrado ainda não foi baixado neste aparelho.");
  assert.equal(statusText("missing"), "O modelo cadastrado não foi encontrado na nuvem.");
  assert.equal(statusText("broken"), "Não foi possível abrir o arquivo do modelo.");
  assert.equal(statusText("suspicious"), "Medidas fora do esperado — confira a unidade (mm ou m).");
  assert.equal(statusText("ok"), "");
});

test("modelo sumiu da nuvem com internet: atualiza a lista e tenta uma vez de novo", async () => {
  const { retryAfterLoadError } = await import("./partSource.js");
  assert.equal(retryAfterLoadError("missing", true, false), true);
  assert.equal(retryAfterLoadError("missing", true, true), false);
  assert.equal(retryAfterLoadError("missing", false, false), false);
  assert.equal(retryAfterLoadError("broken", true, false), false);
});

test("falha de rede (mesmo com o aparelho dizendo online) não vira 'arquivo com defeito'", async () => {
  const { describeLoadError: d, statusText: t } = await import("./partSource.js");
  assert.equal(d({ network: true }, true), "offlineNotDownloaded");
  assert.match(t("offlineNotDownloaded"), /Sem conexão/);
});

test("arquivos guardados no aparelho que não estão mais na lista", async () => {
  const { staleModelUrls } = await import("./partSource.js");
  const urls = ["https://x.supabase.co/storage/v1/object/public/part-models/A-1.glb", "https://x.supabase.co/storage/v1/object/public/part-models/B-2.stl"];
  assert.deepEqual(staleModelUrls(urls, [{ path: "B-2.stl" }]), [urls[0]]);
});

test("aviso de arquivo grande sugere exportar mais leve", async () => {
  const { UPLOAD_ERRORS } = await import("./partSource.js");
  assert.match(UPLOAD_ERRORS.tooBig, /mais leve/);
});
