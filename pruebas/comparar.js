import { normalizar } from "../lib/agente.js";

const contiene = (texto, opciones) => opciones.some((o) => texto.includes(normalizar(o)));

function coincide(h, esperado) {
  const a = normalizar(h.pasaje_a.cita);
  const b = normalizar(h.pasaje_b.cita);
  return (contiene(a, esperado.a) && contiene(b, esperado.b)) || (contiene(b, esperado.a) && contiene(a, esperado.b));
}

export function comparar(hallazgos, { errores, trampa }) {
  const hallado = (e) => hallazgos.some((h) => coincide(h, e));
  return {
    encontrados: errores.filter(hallado).map((e) => e.id),
    perdidos: errores.filter((e) => !hallado(e)).map((e) => e.id),
    extras: hallazgos.filter((h) => !errores.some((e) => coincide(h, e))),
    trampa: hallado(trampa),
  };
}
