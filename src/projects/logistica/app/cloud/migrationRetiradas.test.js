import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(new URL("../../../../../supabase/migrations/20261216000000_retiradas_de_ferramentas.sql", import.meta.url), "utf8");
const policies = sql.match(/create policy[\s\S]*?;/g) || [];

test("retiradas: tabela, uma aberta por ferramenta e tempo real", () => {
  assert.match(sql, /create table public\.tool_checkouts/);
  assert.match(sql, /create unique index tool_checkouts_uma_aberta on public\.tool_checkouts \(factory_id, building_id, cabinet_id, tool_id\) where returned_at is null/);
  assert.match(sql, /alter publication supabase_realtime add table public\.tool_checkouts/);
});

test("retiradas: só aprovados, ninguém apaga, ninguém anônimo", () => {
  assert.match(sql, /revoke all on public\.tool_checkouts from anon/);
  assert.match(sql, /alter table public\.tool_checkouts enable row level security/);
  assert.ok(policies.length >= 3, "políticas");
  for (const p of policies) assert.match(p, /private\.is_approved\(\)/, p);
  assert.doesNotMatch(sql, /using \(true\)/);
  assert.doesNotMatch(sql, /\bdelete\b/i);
});

test("retiradas: o servidor carimba quem e quando; devolver só a aberta", () => {
  assert.match(sql, /new\.taken_by := auth\.uid\(\)/);
  assert.match(sql, /new\.taken_at := now\(\)/);
  assert.match(sql, /new\.returned_at := now\(\)/);
  assert.match(sql, /returned_at is null and \(taken_by = \(select auth\.uid\(\)\) or \(select private\.is_editor\(\)\)\)/);
});

test("retiradas: conta logada só lê, cria e atualiza; ids com tamanho limitado", () => {
  assert.match(sql, /revoke all on public\.tool_checkouts from anon, authenticated;\s*grant select, insert, update on public\.tool_checkouts to authenticated/);
  for (const col of ["building_id", "cabinet_id", "tool_id", "area_id"]) assert.match(sql, new RegExp(col + " text[^,]*check \\(char_length\\(" + col + "\\) <= 64\\)"), col);
});
