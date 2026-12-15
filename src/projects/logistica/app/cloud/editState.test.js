import test from "node:test";
import assert from "node:assert/strict";
import { editState, canEdit, cloudOpen, closedNow, isAdmin, deniedText } from "./editState.js";

const s = (profile, session = { user: {} }) => editState({ configured: true, session, profile });

test("quem pode o quê (pelo perfil)", () => {
  assert.equal(editState({ configured: false, session: null, profile: null }), "local", "sem nuvem: como sempre");
  assert.equal(s(null, null), "viewer");
  assert.equal(s(undefined), "checking", "ainda lendo o perfil e nada guardado");
  assert.equal(s(null), "pending", "entrou e não tem perfil: trata como pendente");
  assert.equal(s({ status: "pendente", role: null }), "pending");
  assert.equal(s({ status: "recusado", role: "editor" }), "rejected");
  assert.equal(s({ status: "aprovado", role: "leitor" }), "not-editor");
  assert.equal(s({ status: "aprovado", role: "editor" }), "editor");
  assert.equal(s({ status: "aprovado", role: "admin" }), "admin");
  assert.equal(s({ status: "aprovado", role: null }), "not-editor", "aprovado sem papel: só ver");
  const all = ["local", "editor", "admin", "not-editor", "pending", "rejected", "checking", "viewer"];
  assert.deepEqual(all.map(canEdit), [true, true, true, false, false, false, false, false]);
  assert.deepEqual(all.map(isAdmin), [false, false, true, false, false, false, false, false]);
});

test("cloudOpen: só aprovados leem a nuvem", () => {
  for (const x of ["editor", "admin", "not-editor"]) assert.equal(cloudOpen(x), true, x);
  for (const x of ["viewer", "local", "pending", "rejected", "checking"]) assert.equal(cloudOpen(x), false, x);
});

test("closedNow: só a saída (aberta → fechada) limpa a fábrica do aparelho", () => {
  assert.equal(closedNow(true, false), true);
  assert.equal(closedNow(false, false), false);
  assert.equal(closedNow(false, true), false);
  assert.equal(closedNow(true, true), false);
});

test("aviso de quem perdeu a permissão (sem falar em e-mail)", () => {
  assert.equal(deniedText("H-01"), "Você não tem mais permissão para editar; a mudança em H-01 não foi salva na nuvem e foi guardada num backup.");
});

test("nuvem fechou com mudanças que não subiram: backup, menos quando a pessoa escolheu sair", async () => {
  const { backupOnClose, lostAccessText } = await import("./editState.js");
  assert.equal(backupOnClose({ pending: 2, leaving: false }), true, "perdeu o acesso");
  assert.equal(backupOnClose({ pending: 2, leaving: true }), false, "saiu e confirmou descartar");
  assert.equal(backupOnClose({ pending: 0, leaving: false }), false);
  assert.equal(lostAccessText(2), "Sua conta perdeu o acesso à fábrica; 2 mudança(s) que não subiram foram guardadas num backup.");
});
