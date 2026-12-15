import test from "node:test";
import assert from "node:assert/strict";
import {
  INTERNAL_DOMAIN,
  normalizeUsername,
  usernameProblem,
  passwordProblem,
  internalEmail,
  isInternalEmail,
  accountLabel,
  authErrorText,
  ROLE_TEXT,
  STATUS_TEXT,
} from "./accounts.js";

test("usuário: normaliza e valida", () => {
  assert.equal(normalizeUsername("  Joao.Silva "), "joao.silva");
  assert.equal(usernameProblem("jo"), "Use de 3 a 20 caracteres.");
  assert.equal(usernameProblem("joão"), "Use só letras sem acento, números, ponto, _ ou -.");
  assert.equal(usernameProblem("joao silva"), "Use só letras sem acento, números, ponto, _ ou -.");
  assert.equal(usernameProblem("a".repeat(21)), "Use de 3 a 20 caracteres.");
  assert.equal(usernameProblem(" Joao.Silva "), null);
});

test("senha", () => {
  assert.equal(passwordProblem("1234567"), "A senha precisa de pelo menos 8 caracteres.");
  assert.equal(passwordProblem("12345678", "12345679"), "As senhas não são iguais.");
  assert.equal(passwordProblem("12345678", "12345678"), null);
  assert.equal(passwordProblem("12345678"), null, "sem repetir: só o tamanho");
});

test("e-mail interno", () => {
  assert.equal(internalEmail(" Joao.Silva"), "joao.silva@" + INTERNAL_DOMAIN);
  assert.equal(isInternalEmail("x@" + INTERNAL_DOMAIN), true);
  assert.equal(isInternalEmail("X@" + INTERNAL_DOMAIN.toUpperCase()), true);
  assert.equal(isInternalEmail("x@gmail.com"), false);
  assert.equal(isInternalEmail(null), false);
});

test("nome mostrado", () => {
  assert.equal(accountLabel({ display_name: "João", username: "joao" }, null), "João");
  assert.equal(accountLabel({ display_name: "", username: "joao" }, null), "joao");
  assert.equal(accountLabel(null, "wel@x.com"), "wel");
  assert.equal(accountLabel(null, null), "");
});

test("erros do login em português", () => {
  assert.equal(authErrorText({ message: "Invalid login credentials" }), "Usuário ou senha errados.");
  assert.equal(authErrorText({ message: "User already registered" }), "Este usuário já existe. Escolha outro.");
  assert.equal(authErrorText({ message: "duplicate key value violates unique constraint" }), "Este usuário já existe. Escolha outro.");
  assert.equal(authErrorText({ message: "Failed to fetch" }), "Sem conexão. Tente de novo.");
  assert.equal(authErrorText({ message: "qualquer outra" }), "Não deu certo. Tente de novo.");
});

test("textos de papel e situação", () => {
  assert.deepEqual(ROLE_TEXT, { admin: "Administrador", editor: "Editor", leitor: "Leitor" });
  assert.deepEqual(STATUS_TEXT, { pendente: "Aguardando aprovação", aprovado: "Aprovado", recusado: "Sem acesso" });
});

test("há quanto tempo", async () => {
  const { timeAgo } = await import("./accounts.js");
  const now = new Date("2026-12-15T12:00:00Z");
  const ago = (ms) => new Date(now.getTime() - ms).toISOString();
  assert.equal(timeAgo(ago(20_000), now), "agora");
  assert.equal(timeAgo(ago(90_000), now), "há 1 min");
  assert.equal(timeAgo(ago(3 * 3600_000), now), "há 3 h");
  assert.equal(timeAgo(ago(26 * 3600_000), now), "há 1 dia");
  assert.equal(timeAgo(ago(2 * 86400_000), now), "há 2 dias");
  assert.equal(timeAgo(null, now), "");
});
