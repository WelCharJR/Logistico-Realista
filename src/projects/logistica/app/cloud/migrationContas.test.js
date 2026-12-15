import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INTERNAL_DOMAIN } from "../../domain/accounts/accounts.js";

const sql = readFileSync(new URL("../../../../../supabase/migrations/20261215000000_contas.sql", import.meta.url), "utf8");

test("migração de contas: nenhuma leitura aberta a qualquer logado", () => {
  for (const name of ["fábrica: logados leem", "prédios: logados leem", "modelos: logados leem", "reposição: quem entrou lê", "reposição: quem entrou pede", "reposição: quem pediu cancela o próprio"])
    assert.match(sql, new RegExp(`drop policy "${name}"`), name);
  assert.doesNotMatch(sql, /using \(true\)/);
  assert.match(sql, /drop table public\.editors/);
});

test("migração de contas: mesmo domínio interno e mesma regra de usuário do app", () => {
  assert.ok(sql.includes("@" + INTERNAL_DOMAIN), "domínio interno");
  assert.ok(sql.includes("'^[a-z0-9._-]{3,20}$'"), "regex do usuário");
});

test("migração de contas: conta nova nasce pendente e ninguém se aprova sozinho", () => {
  assert.match(sql, /status text not null default 'pendente'/);
  assert.match(sql, /Você não pode mudar o próprio acesso\./);
  assert.match(sql, /Precisa ficar pelo menos um administrador\./);
});

test("migração de contas: convite e conta do painel (sem senha) entram como conta de e-mail; senha com e-mail real não", () => {
  assert.doesNotMatch(sql, /invited_at is not null/);
  assert.match(sql, /encrypted_password/);
});

test("migração de contas: a função contas-admin (chave de serviço) consegue ler e mudar perfis", () => {
  assert.match(sql, /grant select, update on public\.profiles to service_role/);
});

test("migração de contas: contas de e-mail ganham um nome que o administrador reconhece", () => {
  assert.match(sql, /split_part\(/);
});

test("domínio interno não pode ser registrado por ninguém", () => {
  assert.match(INTERNAL_DOMAIN, /\.invalid$/);
});
