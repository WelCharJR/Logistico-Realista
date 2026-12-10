import { askText } from "../ui/common/dialogs.js";
import * as edits from "../domain/tools/brocarioEdits.js";
import { nextBrocarioId } from "../domain/tools/brocario.js";

const WHY = "Medida fora da faixa: diâmetro de 1 a 13 mm e comprimento de 40 a 300 mm.";

// Brocário selecionado e as edições (nome, girar, remover, broca de cada furo). selected é o id
// selecionado na tela; a tampa abre sozinha na cena quando o brocário está selecionado.
export function useBrocario({ layout, setLayout, viewOnly, selected, setSelected, setNotice }) {
  const brocario = (layout.brocarios || []).find((b) => b.id === selected) || null;
  const edit = (fn) => !viewOnly && brocario && setLayout((prev) => fn(prev, brocario.id));

  return {
    brocario,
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
