import test from "node:test";
import assert from "node:assert/strict";
import { removeRoom, updateRoom } from "./roomEdits.js";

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
  assert.equal(updateRoom(l, "SL-01", { name: "  " }).layout.rooms[0].name, "Copa");
  assert.equal(updateRoom(l, "SL-01", { wall: "front", x: 0 }).error, "Não cabe aqui"); // porta de pessoas
  assert.equal(updateRoom(l, "XX", { name: "a" }).error, "Sala não encontrada");
});

test("apagar", () => assert.deepEqual(removeRoom(lay({ rooms: [room()] }), "SL-01").rooms, []));
