import Anthropic from "@anthropic-ai/sdk";
import { createHash, timingSafeEqual } from "node:crypto";
import { analizar, validarPaginas } from "../lib/agente.js";

const huella = (s) => createHash("sha256").update(String(s)).digest();

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido." });

  const { ANTHROPIC_API_KEY, CODIGO_DEMO, MODELO } = process.env;
  // Sin código configurado no se analiza: evita que cualquiera gaste el saldo.
  if (!ANTHROPIC_API_KEY || !CODIGO_DEMO)
    return res.status(503).json({ error: "Los análisis nuevos no están configurados. Podés ver el ejemplo." });

  const { paginas, codigo } = req.body ?? {};
  if (!timingSafeEqual(huella(codigo ?? ""), huella(CODIGO_DEMO)))
    return res.status(401).json({ error: "El código de acceso no es correcto." });

  const problema = validarPaginas(paginas);
  if (problema) return res.status(400).json({ error: problema });

  // Se envía una línea JSON por evento, así la página muestra cada paso en vivo.
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  const enviar = (evento) => res.write(JSON.stringify(evento) + "\n");
  try {
    const resultado = await analizar({
      paginas,
      cliente: new Anthropic({ apiKey: ANTHROPIC_API_KEY }),
      modelo: MODELO || "claude-sonnet-5-6",
      avisar: (texto) => enviar({ tipo: "paso", texto }),
    });
    enviar({ tipo: "resultado", resultado });
  } catch (error) {
    // Solo se registra el tipo de error, nunca el texto analizado.
    console.error("Error del análisis:", error?.status ?? "", error?.name);
    enviar({ tipo: "error", error: "No se pudo completar el análisis. Probá de nuevo en unos minutos." });
  }
  res.end();
}
