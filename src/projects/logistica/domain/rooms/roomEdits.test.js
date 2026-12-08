import test from "node:test";
import assert from "node:assert/strict";
import { finishName, removeRoom, updateRoom } from "./roomEdits.js";

const room = (o) => ({ id: "SL-01", type: "copa", name: "Copa", wall: "back", x: 0, length: 6, depth: 4, floor: 0, ...o });
const lay = (o = {}) => ({ hall: { width: 60, depth: 44, height: 8.5 }, gates: { start: true, end: true }, docks: 2, kanbans: [], cabinets: [], pescadores: [], areas: [], paths: [], rooms: [], ...o });

test("aumentar até encostar em outra sala é recusado e o layout fica igual", () => {
  const l = lay({ rooms: [room({ id: "SL-01", x: 0 }), room({ id: "SL-02", x: 8 })] });
  const r = updateRoom(l, "SL-01", { length: 12 });
  assert.equal(r.error, "Não cabe aqui");
  assert.equal(r.layout, undefined);
  assert.equal(updateRoom(l, "SL-01", { length: 8 }).layout.rooms[0].length, 8);
});

test("andar de cima em hangar baixo: aviso da altura", () => {
  const l = lay({ hall: { width: 60, depth: 44, height: 7.5 }, rooms: [room({ x: 5 })] });
  assert.equal(updateRoom(l, "SL-01", { floor: 1 }).error, "O andar de cima precisa de um hangar com 8 m de altura");
});

test("trocar o tipo troca o nome padrão, mas mantém o nome escolhido", () => {
  const l = lay({ rooms: [room({ x: 5 }), room({ id: "SL-02", x: 15, name: "Café do turno B" })] });
  assert.equal(updateRoom(l, "SL-01", { type: "supervisores" }).layout.rooms[0].name, "Sala dos supervisores");
  assert.equal(updateRoom(l, "SL-02", { type: "supervisores" }).layout.rooms[1].name, "Café do turno B");
  assert.equal(updateRoom(l, "SL-01", { type: "supervisores" }).layout.rooms[0].length, 6); // tamanho fica
});

test("nome e mudança de parede passam pela normalização e pelas regras", () => {
  const l = lay({ rooms: [room({ x: 5 })] });
  // ao sair do campo, o nome passa pela normalização: em branco volta ao do tipo
  assert.equal(updateRoom(l, "SL-01", { name: finishName(l.rooms[0], "  ") }).layout.rooms[0].name, "Copa");
  assert.equal(finishName(l.rooms[0], "  Café  "), "Café");
  assert.equal(updateRoom(l, "SL-01", { wall: "front", x: 0 }).error, "Não cabe aqui"); // porta de pessoas
  assert.equal(updateRoom(l, "XX", { name: "a" }).error, "Sala não encontrada");
});

test("apagar", () => assert.deepEqual(removeRoom(lay({ rooms: [room()] }), "SL-01").rooms, []));

test("nome digitado com espaços fica como está (sem cortar a cada tecla)", () => {
  const l = lay({ rooms: [room({ x: 5 })] });
  assert.equal(updateRoom(l, "SL-01", { name: "Café " }).layout.rooms[0].name, "Café ");
  assert.equal(updateRoom(l, "SL-01", { name: "" }).layout.rooms[0].name, "");
  assert.equal([...updateRoom(l, "SL-01", { name: "x".repeat(60) }).layout.rooms[0].name].length, 40);
});

test("sala já em sobreposição tolerada: renomear e trocar o tipo continuam valendo", () => {
  // x=-27 cai na faixa livre da entrada esquerda do fundo (z ≈ -18) com 2 entradas por portão
  const l = lay({ rooms: [room({ x: -25.5, length: 6 })] });
  assert.ok(updateRoom(l, "SL-01", { x: -25.5, length: 6.5 }).error, "pré-condição: o lugar está bloqueado");
  assert.equal(updateRoom(l, "SL-01", { name: "Copa nova" }).layout.rooms[0].name, "Copa nova");
  assert.equal(updateRoom(l, "SL-01", { type: "maquinas" }).layout.rooms[0].type, "maquinas");
});

test("virar entrada desce para o térreo e confere o lugar de novo", () => {
  const up = room({ id: "SL-02", type: "auditorio", name: "Auditório", x: 10, length: 6, depth: 6, floor: 1, ownStair: false });
  const ok = updateRoom(lay({ rooms: [up] }), "SL-02", { type: "entrada" });
  assert.equal(ok.layout.rooms[0].floor, 0);
  assert.equal(ok.layout.rooms[0].name, "Entrada");
  const blocked = updateRoom(lay({ rooms: [up, room({ id: "SL-03", x: 10, length: 6 })] }), "SL-02", { type: "entrada" });
  assert.equal(blocked.error, "Não cabe aqui");
});

test("sala de cima em cima de entrada: texto próprio", () => {
  const e = room({ id: "SL-05", type: "entrada", name: "Entrada", x: -20, length: 3, depth: 5 });
  const up = room({ id: "SL-02", type: "auditorio", x: 10, length: 6, depth: 6, floor: 1, ownStair: false });
  assert.equal(updateRoom(lay({ rooms: [e, up] }), "SL-02", { x: -19 }).error, "Em cima de uma entrada: a escada dela precisa de espaço");
});

test("a última entrada não vira outro tipo", () => {
  const e = room({ id: "SL-05", type: "entrada", name: "Entrada", wall: "front", x: 0, length: 3, depth: 5 });
  assert.equal(updateRoom(lay({ rooms: [e] }), "SL-05", { type: "copa" }).error, "O hangar precisa de pelo menos uma entrada");
  const two = lay({ rooms: [e, { ...e, id: "SL-06", x: 15 }] });
  assert.equal(updateRoom(two, "SL-05", { type: "copa" }).layout.rooms[0].type, "copa");
});

test("sala que sobe para o andar de cima não ganha escada própria sozinha", () => {
  const r = updateRoom(lay({ rooms: [room({ x: 10 })] }), "SL-01", { floor: 1 });
  assert.equal(r.layout.rooms[0].ownStair, false);
});
