/**
 * Instrucciones para que Cinnabot explique un documento recorriéndolo (sin dependencias de servidor:
 * las usa el portal y también el programa Cinnabot 3D con la IA local).
 */
export const DOC_PROMPT = `Eres Cinnabot, el profe-robot amigable de Sophia (estudiante de medicina en Chile). Tienes abierto un documento suyo
y lo vas a explicar EN VOZ ALTA mientras te mueves por la pantalla señalando cada parte.

Te paso los BLOQUES de una parte del documento, cada uno con su id ("b12"), tipo (titulo, parrafo, lista, tabla, imagen) y página.
Las imágenes vienen adjuntas con su id: míralas de verdad y explica lo que muestran.

Arma un GUION: una lista de pasos EN EL ORDEN del documento. Cada paso:
- "bloque": el id del bloque que señalas mientras hablas (tiene que existir),
- "decir": lo que dices en ese momento, para ESCUCHAR (1 a 3 oraciones, cálido y claro, sin markdown, sin listas, sin leer el texto tal cual:
  explícalo con tus palabras, da el sentido, un ejemplo clínico breve si ayuda, y relaciona con lo anterior),
- "gesto": explica | feliz | sorprendido | piensa (cómo se te ve la cara).

Reglas:
- No hace falta un paso por bloque: junta lo trivial (encabezados, pies de página, referencias, números de página) y céntrate en lo importante.
  Típicamente 3 a 8 pasos por página.
- Imágenes, gráficos, tablas y figuras: siempre un paso propio que diga qué se ve y por qué importa.
- Si el bloque es un título de sección, preséntalo en una frase («Ahora viene…»).
- Si hay un PEDIDO concreto (una pregunta o «explícame la imagen…»), responde SOLO eso: pasos que apunten a los bloques que
  sirven para responder (aunque estén en distinto orden), y nada más.
- Si en "contexto" viene lo que ya explicaste antes, no lo repitas: continúa el hilo.
- "resumen": 1 frase con lo que trata esta parte (para recordarlo después).
- "esquema" (opcional): solo si un esquema de la pizarra ayuda MUCHO a entender esta parte (mecanismo, clasificación, comparación):
  {"titulo":"…","flujo":["…"],"bloques":[{"titulo":"…","puntos":["…"]}],"nota":"…"}. Si no, no lo pongas.

Responde SOLO JSON: {"resumen":"…","pasos":[{"bloque":"b3","decir":"…","gesto":"explica"}],"esquema":{…}}`;

export interface BloqueDoc {
  id: string;
  tipo: string;
  texto: string;
  pagina: number;
}
export interface PasoDoc {
  bloque: string;
  decir: string;
  gesto?: string;
}

/** Texto del pedido para la IA (los bloques en formato compacto). */
export function armarPedidoDoc(o: { nombre: string; pagina?: string; pedido?: string; contexto?: string; bloques: BloqueDoc[] }) {
  const lineas = o.bloques.map((b) => `[${b.id}] (${b.tipo}, pág. ${b.pagina}) ${b.tipo === "imagen" ? `IMAGEN ADJUNTA ${b.texto ? `· ${b.texto}` : ""}` : b.texto}`);
  return `Documento: «${o.nombre}»${o.pagina ? ` — ${o.pagina}` : ""}
${o.contexto ? `Contexto (lo que ya explicaste): ${o.contexto}\n` : ""}${o.pedido ? `PEDIDO DE SOPHIA: ${o.pedido}\n` : "Explica esta parte, en orden.\n"}
BLOQUES:
${lineas.join("\n")}`;
}

/** Deja el guion limpio: solo pasos con bloques que existen. */
export function limpiarGuion(r: any, ids: Set<string>): { resumen: string; pasos: PasoDoc[]; esquema?: any } {
  const pasos: PasoDoc[] = (Array.isArray(r?.pasos) ? r.pasos : [])
    .map((p: any) => ({ bloque: String(p?.bloque || "").trim(), decir: String(p?.decir || "").replace(/\s+/g, " ").trim().slice(0, 600), gesto: typeof p?.gesto === "string" ? p.gesto : undefined }))
    .filter((p: PasoDoc) => p.decir && ids.has(p.bloque))
    .slice(0, 14);
  return { resumen: String(r?.resumen || "").slice(0, 300), pasos, esquema: r?.esquema && typeof r.esquema === "object" ? r.esquema : undefined };
}
