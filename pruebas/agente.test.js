// Pruebas sin conexión: un modelo simulado comprueba el bucle y los controles.
// No miden la calidad del análisis; para eso está evaluar.js.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { analizar, crearHerramientas, validarPaginas, LIMITES } from "../lib/agente.js";
import { comparar } from "./comparar.js";

const leer = async (ruta) => JSON.parse(await readFile(new URL(ruta, import.meta.url), "utf8"));
const cuento = await leer("./cuento.json");
const { paginas } = cuento;
const edad = {
  tipo: "edad", titulo: "La edad de Elena cambia", explicacion: "Pasan dos días.", confianza: "alta",
  pasaje_a: { pagina: 1, cita: "Tenía treinta y cuatro años" },
  pasaje_b: { pagina: 4, cita: "a sus cuarenta y un años" },
};

function simulado(turnos) {
  const pedidos = [];
  return {
    pedidos,
    messages: {
      async create(p) {
        pedidos.push(structuredClone(p));
        const turno = turnos.shift();
        if (turno instanceof Error) throw turno;
        return {
          stop_reason: turno?.length ? "tool_use" : "end_turn",
          usage: { input_tokens: 10, output_tokens: 5 },
          content: turno?.length
            ? turno.map(([name, input], i) => ({ type: "tool_use", id: `t${pedidos.length}_${i}`, name, input }))
            : [{ type: "text", text: "…" }],
        };
      },
    },
  };
}

test("rechaza citas inventadas o de otra página", () => {
  const caja = crearHerramientas(paginas);
  const con = (cita, pagina = 1) => ({ ...edad, pasaje_a: { pagina, cita } });
  assert.throws(() => caja.ejecutar("registrar_contradiccion", con("Elena tenía veinte años")), /textualmente/);
  assert.throws(() => caja.ejecutar("registrar_contradiccion", con("Tenía treinta y cuatro años", 2)), /textualmente/);
  assert.throws(() => caja.ejecutar("registrar_contradiccion", con("Tenía treinta y cuatro años", 99)), /no existe/);
  assert.equal(caja.hallazgos.length, 0);
});

test("no puede terminar sin leer todo ni registrar dos veces lo mismo", () => {
  const caja = crearHerramientas(paginas);
  assert.throws(() => caja.ejecutar("terminar"), /falta leer/);
  caja.ejecutar("registrar_contradiccion", edad);
  assert.throws(() => caja.ejecutar("registrar_contradiccion", edad), /ya está/);
  assert.throws(() => caja.ejecutar("constructor"), /no existe/);
});

test("la búsqueda ignora acentos y mayúsculas", () => {
  assert.match(crearHerramientas(paginas).ejecutar("buscar", { texto: "ECHEVERRIA" }), /^p\. 1: Elena Echeverría/);
});

test("el bucle completo devuelve el hallazgo", async () => {
  const cliente = simulado([
    [["leer_paginas", { desde: 1, hasta: 5 }], ["leer_paginas", { desde: 6, hasta: 6 }]],
    [["registrar_contradiccion", edad]],
    [["terminar", {}]],
  ]);
  const r = await analizar({ paginas, cliente, modelo: "simulado" });
  assert.equal(r.completo, true);
  assert.equal(r.hallazgos.length, 1);
  assert.equal(r.uso.entrada, 30);
  assert.equal(JSON.stringify(cliente.pedidos[2]).split("cache_control").length - 1, 1);
});

test("se detiene en el límite de vueltas y lo informa", async () => {
  const r = await analizar({ paginas, cliente: simulado([]), modelo: "x", limites: { ...LIMITES, vueltas: 3 } });
  assert.equal(r.completo, false);
  assert.equal(r.vueltas, 3);
});

test("si el modelo falla a mitad de camino conserva lo encontrado", async () => {
  const r = await analizar({ paginas, cliente: simulado([[["registrar_contradiccion", edad]], new Error("caída")]), modelo: "x" });
  assert.equal(r.completo, false);
  assert.equal(r.hallazgos.length, 1);
});

test("valida la entrada", () => {
  assert.equal(validarPaginas(paginas), null);
  assert.ok(validarPaginas(undefined));
  assert.ok(validarPaginas([1]));
  assert.ok(validarPaginas(["corto"]));
  assert.ok(validarPaginas(Array(41).fill("texto largo ".repeat(10))));
});

test("las citas del ejemplo existen en el cuento", async () => {
  const ejemplo = await leer("../public/ejemplo-resultado.json");
  const caja = crearHerramientas(paginas);
  ejemplo.hallazgos.forEach((h) => caja.ejecutar("registrar_contradiccion", h));
});

test("la comparación reconoce aciertos y omisiones", () => {
  const c = comparar([edad], cuento);
  assert.deepEqual(c.encontrados, ["edad de Elena"]);
  assert.equal(c.perdidos.length, 5);
  assert.equal(c.extras.length, 0);
  assert.equal(c.trampa, false);
});
