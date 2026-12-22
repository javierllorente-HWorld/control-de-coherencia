// Genera el informe en Word con el mismo código que usa la página y revisa su contenido.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inflateRawSync } from "node:zlib";
import { comoBlob } from "../public/informe.js";

const ejemplo = JSON.parse(await readFile(new URL("../public/ejemplo-resultado.json", import.meta.url), "utf8"));

// Lector mínimo de ZIP: devuelve { ruta: texto } usando el directorio central.
function abrirZip(buf) {
  let fin = buf.length - 22;
  while (buf.readUInt32LE(fin) !== 0x06054b50) fin--;
  const archivos = {};
  for (let i = 0, p = buf.readUInt32LE(fin + 16); i < buf.readUInt16LE(fin + 10); i++) {
    const metodo = buf.readUInt16LE(p + 10), tam = buf.readUInt32LE(p + 20);
    const largoNombre = buf.readUInt16LE(p + 28), extra = buf.readUInt16LE(p + 30), coment = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const nombre = buf.toString("utf8", p + 46, p + 46 + largoNombre);
    const inicio = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const datos = buf.subarray(inicio, inicio + tam);
    archivos[nombre] = (metodo === 8 ? inflateRawSync(datos) : datos).toString("utf8");
    p += 46 + largoNombre + extra + coment;
  }
  return archivos;
}

const generar = async (datos) => abrirZip(Buffer.from(await (await comoBlob(datos)).arrayBuffer()));
const texto = (xml) => [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");

test("el informe en Word tiene el contenido, los estilos y la tabla de pasajes", async () => {
  const decisiones = ejemplo.hallazgos.map((_, i) => (i === 0 ? "error" : i === 1 ? "correcto" : "pendiente"));
  const zip = await generar({ nombre: "cuento-prueba.pdf", resultado: ejemplo, decisiones });
  const doc = zip["word/document.xml"];
  assert.ok(doc && zip["word/styles.xml"] && zip["[Content_Types].xml"], "faltan partes del .docx");
  const t = texto(doc);

  assert.match(doc, /<w:pStyle w:val="Title"\/>/);
  assert.equal(doc.match(/<w:pStyle w:val="Heading1"\/>/g).length, ejemplo.hallazgos.length);
  assert.equal(doc.match(/<w:tbl>/g).length, ejemplo.hallazgos.length);
  assert.ok(t.includes("Informe de coherencia") && t.includes("Texto: cuento-prueba.pdf") && t.includes("Fecha: "));
  assert.ok(t.includes("Generado con asistencia de IA"));
  assert.ok(!t.includes("incompleta"));
  assert.ok(t.includes("Decisión: Es un error") && t.includes("Decisión: Está bien así") && t.includes("Decisión: Sin revisar"));
  for (const h of ejemplo.hallazgos) {
    assert.ok(t.includes(h.titulo) && t.includes(h.explicacion.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")));
    for (const p of [h.pasaje_a, h.pasaje_b]) {
      assert.ok(t.includes(`Página ${p.pagina}`));
      assert.ok(t.includes(`«${p.cita}»`), `falta la cita: ${p.cita}`);
    }
  }
});

test("el informe avisa si la revisión quedó incompleta", async () => {
  const resultado = { ...ejemplo, completo: false, motivo: "límite de vueltas" };
  const zip = await generar({ nombre: "x.pdf", resultado, decisiones: ejemplo.hallazgos.map(() => "pendiente") });
  assert.ok(texto(zip["word/document.xml"]).includes("Atención: la revisión quedó incompleta."));
});
