// Arma el informe en Word (.docx) en el navegador. Este módulo y la librería
// se cargan recién al tocar "Descargar informe"; nada se manda al servidor.
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  Table, TableRow, TableCell, WidthType,
} from "./vendor/docx.mjs";

const ETIQUETA = { error: "Es un error", correcto: "Está bien así", pendiente: "Sin revisar" };

const parrafo = (texto) => new Paragraph({ children: [new TextRun(texto)] });

function tablaDePasajes(h) {
  const pasajes = [h.pasaje_a, h.pasaje_b];
  const celda = (hijos) => new TableCell({ width: { size: 50, type: WidthType.PERCENTAGE }, children: hijos });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: pasajes.map((p) =>
          celda([new Paragraph({ children: [new TextRun({ text: `Página ${p.pagina}`, bold: true })] })])),
      }),
      new TableRow({ children: pasajes.map((p) => celda([parrafo(`«${p.cita}»`)])) }),
    ],
  });
}

export function armarInforme({ nombre, resultado, decisiones }, fecha = new Date()) {
  const encabezado = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun("Informe de coherencia")] }),
    parrafo(`Texto: ${nombre}`),
    parrafo(`Fecha: ${fecha.toLocaleDateString("es-AR")}`),
    parrafo(`Generado con asistencia de IA (${resultado.modelo ?? "muestra manual"}). Las decisiones son del corrector.`),
  ];
  if (resultado.origen === "manual") encabezado.push(parrafo("Hallazgos escritos a mano como muestra de formato."));
  if (!resultado.completo)
    encabezado.push(new Paragraph({ children: [new TextRun({ text: "Atención: la revisión quedó incompleta.", bold: true })] }));

  const hallazgos = resultado.hallazgos.flatMap((h, i) => [
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(`${i + 1}. ${h.titulo}`)] }),
    new Paragraph({ children: [new TextRun({ text: "Decisión: ", bold: true }), new TextRun(ETIQUETA[decisiones[i]])] }),
    tablaDePasajes(h),
    parrafo(h.explicacion),
  ]);

  return new Document({
    title: "Informe de coherencia",
    creator: "Control de coherencia",
    styles: { default: { document: { run: { language: { value: "es-AR" } } } } },
    sections: [{ children: [...encabezado, ...hallazgos] }],
  });
}

export const comoBlob = (datos) => Packer.toBlob(armarInforme(datos));
