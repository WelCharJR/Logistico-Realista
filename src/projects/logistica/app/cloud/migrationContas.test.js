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
