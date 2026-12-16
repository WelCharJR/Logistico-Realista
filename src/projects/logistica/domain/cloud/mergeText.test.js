import test from "node:test";
import assert from "node:assert/strict";
import { mergeText } from "./mergeText.js";

test("mergeText: sem conflito diz que juntou", () => {
  assert.equal(mergeText({ where: "H-01", by: "Ana", conflicts: [], lost: false }), "Ana também mexeu no H-01 agora há pouco; as mudanças dos dois foram juntadas.");
});

test("mergeText: conflito ao vivo nomeia os itens (até 3) e diz que ficou a sua", () => {
  const t = mergeText({ where: "H-01", by: null, conflicts: ["kanbans K-01", "areas A-2", "hall.width", "kanbans K-09"], lost: false });
  assert.equal(t, "Outra pessoa mexeu nas mesmas coisas que você no H-01 (K-01, A-2, medidas e mais 1); ficou a sua versão nelas e o resto foi juntado.");
});

test("mergeText: feito sem rede, a da nuvem fica e o seu vai para backup", () => {
  assert.equal(
    mergeText({ where: "pátio", by: "Bia", conflicts: ["roads R-1"], lost: true }),
    "Bia mexeu nas mesmas coisas que você no pátio (R-1) enquanto você estava sem conexão; nelas ficou a versão da nuvem (a sua foi guardada num backup) e o resto foi juntado.",
  );
});
