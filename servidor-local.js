// Servidor para probar en tu computadora. En Vercel no se usa.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import handler from "./api/analizar.js";

const raiz = new URL("./public/", import.meta.url).pathname;
const tipos = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".pdf": "application/pdf" };
const puerto = process.env.PUERTO || 3000;

createServer(async (req, res) => {
  const ruta = new URL(req.url, "http://localhost").pathname;
  try {
    if (ruta === "/api/analizar") {
      let cuerpo = "";
      for await (const parte of req.setEncoding("utf8")) cuerpo += parte;
      req.body = cuerpo ? JSON.parse(cuerpo) : {};
      res.status = (n) => ((res.statusCode = n), res);
      res.json = (o) => res.setHeader("Content-Type", "application/json").end(JSON.stringify(o));
      return await handler(req, res);
    }
    const archivo = join(raiz, normalize(ruta === "/" ? "/index.html" : ruta));
    const datos = await readFile(archivo);
    res.setHeader("Content-Type", tipos[extname(archivo)] ?? "application/octet-stream").end(datos);
  } catch {
    if (!res.headersSent) res.statusCode = 404;
    res.end("No encontrado");
  }
}).listen(puerto, "127.0.0.1", () => console.log(`Abrí http://localhost:${puerto}`));
