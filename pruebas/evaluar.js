// Corre el agente de verdad sobre el cuento de prueba, mide el resultado
// y reemplaza el ejemplo que muestra la página. Gasta saldo de la API.
import Anthropic from "@anthropic-ai/sdk";
import { readFile, writeFile } from "node:fs/promises";
import { analizar } from "../lib/agente.js";
import { comparar } from "./comparar.js";

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Falta ANTHROPIC_API_KEY en el archivo .env");
  process.exit(1);
}
const cuento = JSON.parse(await readFile(new URL("./cuento.json", import.meta.url), "utf8"));
const resultado = await analizar({
  paginas: cuento.paginas,
  cliente: new Anthropic(),
  modelo: process.env.MODELO || "claude-sonnet-5-6",
  avisar: (t) => console.log("·", t),
});
const c = comparar(resultado.hallazgos, cuento);

console.log(`\nErrores encontrados: ${c.encontrados.length} de ${cuento.errores.length}`);
console.log(`No encontrados: ${c.perdidos.join(", ") || "ninguno"}`);
console.log(`Marcas fuera de la lista (revisalas a mano): ${c.extras.map((h) => h.titulo).join("; ") || "ninguna"}`);
console.log(`Cayó en la trampa: ${c.trampa ? "sí" : "no"}`);
console.log(`Tokens: ${resultado.uso.entrada} de entrada, ${resultado.uso.salida} de salida`);

if (!resultado.completo) {
  console.error(`Revisión incompleta (${resultado.motivo}). No se reemplazó el ejemplo.`);
  process.exit(1);
}
await writeFile(
  new URL("../public/ejemplo-resultado.json", import.meta.url),
  JSON.stringify({ origen: "agente", ...resultado }, null, 2) + "\n",
);
console.log("Ejemplo de la página actualizado.");
