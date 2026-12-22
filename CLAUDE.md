# Control de coherencia

Agente que busca contradicciones en textos narrativos. Interfaz, código y documentación en español rioplatense.

- `lib/agente.js`: bucle, herramientas y límites. `api/analizar.js`: función de Vercel. `public/`: página, sin framework ni build.
- `npm test` no usa la API. `npm run evaluar` sí, y gasta saldo: preguntá antes de correrlo.

Reglas que no se rompen:
- El agente señala; no reescribe ni juzga la obra. Decide una persona.
- Toda cita se comprueba contra el texto en código.
- No guardar ni registrar en logs el texto analizado.
- No mostrar claves ni leer `.env`.
- No poner en el README resultados que no salgan de una corrida real.
