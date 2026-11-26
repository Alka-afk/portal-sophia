---
tags: [portal-sophia, cinnabot]
---
↑ [[Cinnabot]]
# Clases con Cinnabot (pizarra)

Tarjeta en el [[Página de inicio (Hub)|Hub]] → ventana donde Sophia elige materia y tema → Cinnabot da la clase hablando, se mueve a un lado y usa una pizarra.

## La pizarra
- Imágenes reales (Wikimedia).
- **Esquema animado que se dibuja al ritmo de la voz**: cada parte aparece cuando Cinnabot la nombra y se resalta mientras habla de ella, y la nota clave sale al final. Ya no se usa Mermaid, que salía como código crudo; si la IA igual lo manda, se convierte al esquema (PR #30).
- **Videos cortos de YouTube** (necesitan `YOUTUBE_API_KEY` en Netlify; sin ella se muestra una imagen).
- **Animaciones dibujadas por la IA**, que corren en un marco aislado, sin acceso al portal ni a internet.
- **Sus apps** (PR #7): «revisa lector comparado, el resumen del capítulo 1» abre la app en la pizarra, va a esa parte, la resalta y Cinnabot la explica con el texto exacto. Botones «Ir ahí ↻» y «Agrandar». Ver [[Publicar y conectar apps]].

## Hablarle
- Se le interrumpe por voz o por texto: «sigamos», «repite», «hazme 5 preguntas» o cualquier pregunta.
- **Preguntas**: Cinnabot las lee en voz alta y se responden por voz («la B», «la tercera») o con clic, con corrección y puntaje.
- **Voz**: botón «🎙️ Voz» con Deepgram (principal), Gemini (respaldo) y la del navegador; al elegir una, saluda para escucharla. Las clases parten con Deepgram. Ver [[Voces y gasto de créditos]].
- La voz va frase por frase y prepara las 2 siguientes mientras suena la actual.

## Estabilidad (PR #18)
- Hay menos errores de «se me enredó la conexión»: el servidor reparte el tiempo antes del corte de 40 s de Netlify.
- Si Haiku entrega una respuesta incompleta, responde otra IA.
- La clase reintenta sola una vez, y el aviso muestra el motivo real.

## El cerebro
Todo lo piensa Claude Haiku (o, si no está, las IAs gratis) y llega como JSON: `/api/clase/turn`, `/api/clase/animation` y `/api/clase/video` (`src/shared/ai/clase.ts`).

## Versiones más nuevas
- En 3D, con salón, gestos y compañero flotante: [[Cinnabot 3D]].
- Clase preparada a partir de documentos: [[Cinnabot con documentos]].

## Cómo llegó a ser así
[[PR 04 - Clases con Cinnabot 🎓|#4]] · [[PR 07 - Clases abrir tus apps en la sección pedida 📚|#7]] · [[PR 09 - Clases botón «Voz» para elegir la voz 🎙️|#9]] · [[PR 11 - Elegir la voz en el chat y en las clases (Deepgram, Gemini o navegador)|#11]] · [[PR 18 - Clases más estables + arreglos de interfaz para tablet y PC|#18]] · [[PR 30 - Modo voz v2 modos de estudio, en vivo, apuntes, esquemas y guardar la clase|#30]] (esquema al ritmo de la voz)

## Código
`ClaseCinnabot.tsx`, `src/shared/ai/clase.ts`, `src/lib/claseApps.ts`, `EsquemaAnimado.tsx`. Pruebas: `test/clase.test.ts`, `test/claseApps.test.ts`.
