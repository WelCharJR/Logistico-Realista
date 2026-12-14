import { useState } from "react";
import { askConfirm, askText } from "../ui/common/dialogs.js";
import * as edits from "../domain/tools/brocarioEdits.js";
import { filledBits, nextBrocarioId } from "../domain/tools/brocario.js";

const WHY = "Medida fora da faixa: diâmetro de 1 a 13 mm e comprimento de 40 a 300 mm.";

// Brocário selecionado e as edições (nome, girar, remover, broca de cada furo). selected é o id
// selecionado na tela; a tampa abre sozinha na cena quando o brocário está selecionado.
export function useBrocario({ layout, setLayout, viewOnly, selected, setSelected, setNotice }) {
  const brocario = (layout.brocarios || []).find((b) => b.id === selected) || null;
  const edit = (fn) => !viewOnly && brocario && setLayout((prev) => fn(prev, brocario.id));
  const [hint, setHint] = useState(null); // furo marcado pela busca ({ id, holeId })
  const [open, setOpen] = useState(null); // furo aberto no cartão
  const [peek, setPeek] = useState(null); // furo sob o mouse na grade do cartão

  return {
    brocario,
    // a broca deste furo fica levantada na cena: a da grade sob o mouse, senão a do furo aberto
    liftHole: brocario ? (peek ?? open) : null,
    focusHole: setOpen,
    peekHole: setPeek,
    hint: hint && brocario && hint.id === brocario.id ? hint.holeId : null,
    clearHint: () => setHint(null), // o cartão já marcou o furo
    // busca de broca: seleciona o brocário e marca o furo no cartão
    showHole: ({ brocarioId, holeId }) => {
      setSelected(brocarioId);
      setHint({ id: brocarioId, holeId });
    },
    // armários pescadores para pôr em cima: [{ id, name, busy }] (busy = outro brocário já está nele)
    pescadores: (layout.pescadores || []).map((p) => ({ id: p.id, name: p.name, busy: (layout.brocarios || []).some((b) => b.on === p.id && b.id !== brocario?.id) })),
    mount: (pescadorId) => {
      if (!brocario || viewOnly) return;
      const r = edits.mountOn(layout, brocario.id, pescadorId);
      if (r.error) return setNotice?.(r.error === "ocupado" ? "Já tem um brocário em cima desse armário." : "Armário não encontrado.");
      setLayout((prev) => edits.mountOn(prev, brocario.id, pescadorId).layout);
      setNotice?.(pescadorId ? "Em cima do armário " + pescadorId + ". Ele acompanha o armário." : "No chão, na frente do armário. Arraste para o lugar certo.");
    },
    // tamanho ({ cols } e/ou { rows }): cada broca fica na mesma fileira e coluna; se alguma ficar
    // sem furo, pergunta antes
    setSize: async (size) => {
      if (!brocario || viewOnly) return;
      const next = edits.setSize(layout, brocario.id, size).brocarios?.find((b) => b.id === brocario.id);
      const lost = filledBits(brocario).length - filledBits(next).length;
      if (lost > 0 && !(await askConfirm({ title: "Diminuir o brocário?", danger: true, body: `${lost} ${lost === 1 ? "broca sai" : "brocas saem"} dos furos que deixam de existir.`, confirm: "Diminuir" }))) return;
      edit((l, id) => edits.setSize(l, id, size));
    },
    // faltando/quebrada: qualquer um marca, mesmo em consulta (quem vê na bancada nem sempre edita)
    setBitState: (holeId, state) => brocario && setLayout((prev) => edits.setBitState(prev, brocario.id, holeId, state)),
    rename: (name) => edit((l, id) => edits.renameBrocario(l, id, name)),
    rotate: (delta) => edit((l, id) => edits.rotateBrocario(l, id, delta)),
    remove: () => {
      if (!brocario || viewOnly) return;
      setSelected(null);
      edit(edits.removeBrocario);
    },
    // grava a broca do furo; a checagem é refeita no layout mais novo (a nuvem pode ter mudado)
    setBit: (holeId, size) => {
      if (!brocario || viewOnly) return false;
      if (edits.setBit(layout, brocario.id, holeId, size).error) {
        setNotice?.(WHY);
        return false;
      }
      setLayout((prev) => {
        const r = edits.setBit(prev, brocario.id, holeId, size);
        return r.error ? prev : r.layout;
      });
      return true;
    },
    clearBit: (holeId) => {
      if (!brocario || viewOnly) return;
      setLayout((prev) => edits.clearBit(prev, brocario.id, holeId));
    },
    add: async () => {
      if (viewOnly) return;
      const name = await askText({ title: "Novo brocário", label: "Nome (vazio usa o nome genérico)", confirm: "Adicionar" });
      if (name === null) return;
      const id = nextBrocarioId(layout.brocarios || []);
      setLayout((prev) => edits.addBrocario(prev, name).layout);
      setSelected(id);
      setNotice?.("Brocário adicionado. Arraste-o para o local desejado.");
    },
  };
}
