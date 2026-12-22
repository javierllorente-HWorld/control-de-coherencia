const $ = (id) => document.getElementById(id);
const crear = (etiqueta, texto = "", clase = "") => {
  const e = document.createElement(etiqueta);
  e.textContent = texto; // siempre texto plano: nada del PDF ni del modelo se interpreta como HTML
  if (clase) e.className = clase;
  return e;
};

let actual = null; // { nombre, resultado, decisiones }

function avisar(texto) {
  $("aviso").textContent = texto;
  $("aviso").hidden = !texto;
}

async function leerPdf(archivo) {
  const pdfjs = await import("./vendor/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "./vendor/pdf.worker.min.mjs";
  const tarea = pdfjs.getDocument({ data: await archivo.arrayBuffer() });
  const pdf = await tarea.promise;
  try {
    if (pdf.numPages > 40) throw new Error("El límite de esta demo es de 40 páginas.");
    const paginas = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      const texto = items.map((i) => i.str + (i.hasEOL ? "\n" : "")).join("");
      // Une las palabras cortadas con guion al final del renglón.
      paginas.push(texto.replace(/(\p{Ll})-\n(\p{Ll})/gu, "$1$2").replace(/\s+/g, " ").trim());
    }
    return paginas;
  } finally {
    await tarea.destroy();
  }
}

function mostrar(nombre, resultado) {
  actual = { nombre, resultado, decisiones: resultado.hallazgos.map(() => "pendiente") };
  const n = resultado.hallazgos.length;
  $("titulo-resultado").textContent =
    n === 0 ? "No se marcaron contradicciones" : n === 1 ? "1 posible contradicción" : `${n} posibles contradicciones`;
  const notas = [];
  if (resultado.origen === "manual")
    notas.push("Muestra escrita a mano para ver el formato: todavía no la generó el agente.");
  if (!resultado.completo) notas.push(`Revisión incompleta (${resultado.motivo}): se leyeron ${resultado.paginasLeidas} de ${resultado.paginas} páginas.`);
  $("estado").textContent = [nombre, ...notas].join(". ").replace(/\.\./g, ".");
  $("hallazgos").replaceChildren(...resultado.hallazgos.map(tarjeta));
  $("resultado").hidden = false;
  $("titulo-resultado").focus();
}

function tarjeta(h, i) {
  const art = crear("article");
  const pasajes = crear("div", "", "pasajes");
  for (const p of [h.pasaje_a, h.pasaje_b]) {
    const fig = crear("figure");
    fig.append(crear("figcaption", `Página ${p.pagina}`), crear("blockquote", p.cita));
    pasajes.append(fig);
  }
  const decision = crear("div", "", "decision");
  const botones = [["error", "Es un error"], ["correcto", "Está bien así"]].map(([valor, texto]) => {
    const b = crear("button", texto);
    b.type = "button";
    b.setAttribute("aria-pressed", "false");
    b.onclick = () => {
      actual.decisiones[i] = actual.decisiones[i] === valor ? "pendiente" : valor;
      botones.forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.valor === actual.decisiones[i])));
    };
    b.dataset.valor = valor;
    return b;
  });
  decision.append(...botones);
  art.append(crear("h3", h.titulo), crear("p", `Tipo: ${h.tipo}. Confianza del agente: ${h.confianza}.`, "datos"), pasajes, crear("p", h.explicacion), decision);
  return art;
}

function informe({ nombre, resultado, decisiones }) {
  const etiqueta = { error: "Es un error", correcto: "Está bien así", pendiente: "Sin revisar" };
  return [
    "# Informe de coherencia", "",
    `Texto: ${nombre}`,
    `Fecha: ${new Date().toLocaleDateString("es-AR")}`,
    `Generado con asistencia de IA (${resultado.modelo ?? "muestra manual"}). Las decisiones son del corrector.`,
    ...(resultado.origen === "manual" ? ["Hallazgos escritos a mano como muestra de formato."] : []),
    ...(resultado.completo ? [] : ["Atención: la revisión quedó incompleta."]), "",
    ...resultado.hallazgos.flatMap((h, i) => [
      `## ${i + 1}. ${h.titulo}`, "",
      `Decisión: ${etiqueta[decisiones[i]]}`, "",
      `- Página ${h.pasaje_a.pagina}: «${h.pasaje_a.cita}»`,
      `- Página ${h.pasaje_b.pagina}: «${h.pasaje_b.cita}»`, "",
      h.explicacion, "",
    ]),
  ].join("\n");
}

$("descargar").onclick = () => {
  const url = URL.createObjectURL(new Blob([informe(actual)], { type: "text/markdown;charset=utf-8" }));
  const a = crear("a");
  a.href = url;
  a.download = "informe-coherencia.md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

$("ver-ejemplo").onclick = async () => {
  avisar("");
  try {
    const r = await fetch("ejemplo-resultado.json");
    if (!r.ok) throw new Error();
    $("progreso").hidden = true;
    mostrar("Cuento de prueba", await r.json());
  } catch {
    avisar("No se pudo cargar el ejemplo.");
  }
};

$("formulario").onsubmit = async (e) => {
  e.preventDefault();
  avisar("");
  const archivo = $("archivo").files[0];
  $("analizar").disabled = $("ver-ejemplo").disabled = true;
  $("resultado").hidden = true;
  $("pasos").replaceChildren(crear("li", "Abre el PDF"));
  $("progreso").hidden = false;
  try {
    let paginas;
    try {
      paginas = await leerPdf(archivo);
    } catch (error) {
      throw new Error(error.message.startsWith("El límite") ? error.message : "No se pudo leer el PDF. Puede estar dañado o tener contraseña.");
    }
    const r = await fetch("/api/analizar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paginas, codigo: $("codigo").value }),
    });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "El servidor no respondió bien.");
    const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let resto = "";
    let resultado = null;
    for (;;) {
      const { value, done } = await lector.read();
      if (done) break;
      const lineas = (resto + value).split("\n");
      resto = lineas.pop();
      for (const linea of lineas.filter(Boolean)) {
        const ev = JSON.parse(linea);
        if (ev.tipo === "paso") {
          $("pasos").append(crear("li", ev.texto));
          $("pasos").scrollTop = $("pasos").scrollHeight;
        } else if (ev.tipo === "resultado") resultado = ev.resultado;
        else throw new Error(ev.error);
      }
    }
    if (!resultado) throw new Error("La conexión se cortó antes de terminar.");
    mostrar(archivo.name, resultado);
  } catch (error) {
    $("progreso").hidden = true;
    avisar(error instanceof TypeError ? "No hay conexión con el servidor." : error.message);
  } finally {
    $("analizar").disabled = $("ver-ejemplo").disabled = false;
  }
};
