import test from "node:test";
import assert from "node:assert/strict";
import { devToolsAllowed } from "./devAccess.js";

const owner = "welingtoncharnetjr@gmail.com";

test("ferramentas de desenvolvedor só para o dono (com a nuvem ligada)", () => {
  assert.equal(devToolsAllowed({ dev: false, cloud: true, email: owner, owner }), false, "build de produção: nunca");
  assert.equal(devToolsAllowed({ dev: true, cloud: false, email: null, owner: null }), true, "sem nuvem: como sempre");
  assert.equal(devToolsAllowed({ dev: true, cloud: true, email: owner, owner }), true);
  assert.equal(devToolsAllowed({ dev: true, cloud: true, email: "WELINGTONCHARNETJR@gmail.com ", owner }), true, "maiúsculas e espaços");
  assert.equal(devToolsAllowed({ dev: true, cloud: true, email: "cokedib461@linuzer.com", owner }), false);
  assert.equal(devToolsAllowed({ dev: true, cloud: true, email: null, owner }), false, "sem login");
  assert.equal(devToolsAllowed({ dev: true, cloud: true, email: owner, owner: "" }), false, "dono não configurado: ninguém");
});
