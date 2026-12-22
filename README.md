# Control de coherencia

Un agente de IA que lee una narración y busca datos que se contradicen: un personaje que cambia de edad, una fecha que no cierra, un apellido escrito de dos formas. Muestra los dos pasajes enfrentados y una persona decide si es un error.

Es un proyecto personal de demostración, sin relación con ninguna editorial.

## Cómo funciona

```mermaid
flowchart LR
  A[PDF] --> B[El navegador extrae el texto]
  B --> C[Claude decide el próximo paso]
  C --> D[Leer páginas]
  C --> E[Buscar en el texto]
  C --> F[Marcar una contradicción]
  D --> C
  E --> C
  F --> G{¿Las citas son literales?}
  G -- No --> C
  G -- Sí --> H[Una persona decide]
```

No es una sola pregunta a un modelo. Claude elige qué leer y qué buscar, y vuelve al texto para comprobar sus sospechas antes de marcarlas.

## Uso responsable

| Riesgo | Qué hace el proyecto |
|---|---|
| Que la IA invente un pasaje | El código comprueba que cada cita exista en la página indicada. Si no existe, la rechaza. |
| Que la IA decida sobre la obra | Solo señala. No reescribe, no puntúa y no opina sobre la calidad. |
| Que se filtre un manuscrito | La página pide confirmar que el texto no es inédito ni confidencial. No guarda archivos ni registra su contenido. |
| Que una revisión parcial parezca completa | No puede terminar sin leer todas las páginas. Si se corta, lo avisa. |
| Que se dispare el gasto | Código de acceso, límite de páginas, de pasos y de tiempo. |

**Lo que no resuelve.** Que una cita sea literal no prueba que la contradicción sea real. El agente puede marcar de más y pasar errores por alto. El texto se envía a la API de Anthropic: para usarlo con manuscritos reales, la empresa tendría que aprobar antes las condiciones de privacidad y de derechos de autor.

## Resultados

El cuento de prueba tiene 6 errores puestos a propósito y una trampa: un personaje que miente y después lo confiesa. `npm run evaluar` mide cuántos encuentra y si cae en la trampa.

Corrida del 21 de diciembre de 2026, con el modelo `claude-sonnet-5-6`:

- Errores encontrados: 6 de 6.
- Marcas de más: 0.
- Cayó en la trampa: no.
- Tokens: 10.224 de entrada y 2.593 de salida.

Es una sola corrida sobre un cuento corto: no alcanza para sacar conclusiones generales. Otra corrida puede dar otro resultado, y un texto largo es más difícil.

## Probarlo en tu computadora

Necesitás Node 20.12 o superior y una clave de la API de Claude.

```bash
npm install
cp .env.example .env   # completá la clave y el código
npm test               # pruebas sin conexión, gratis
npm run evaluar        # corre el agente de verdad, usa saldo
npm run local          # abre la página en http://localhost:3000
```

## Límites

- PDF con texto, no escaneados, de hasta 40 páginas.
- Pensado para narrativa en español.
- Probado con un solo cuento, escrito con IA para este proyecto.

## Créditos

Desarrollado con ayuda de Claude. La lectura de PDF usa [PDF.js](https://mozilla.github.io/pdf.js/) (licencia Apache 2.0). El informe en Word se arma en el navegador con [docx](https://github.com/dolanmiu/docx) 9.16.2 (licencia MIT).
