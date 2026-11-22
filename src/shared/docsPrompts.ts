/**
 * Cinnabot con documentos: instrucciones para ANALIZAR (razonar sobre todos los documentos) y para armar PASOS
 * (lo que dice, a qué bloque apunta, qué aparece en la pizarra y cómo se mueve).
 * Sin dependencias de servidor: lo usa el portal y también el programa Cinnabot 3D con la IA local.
 */
import { limpiarEsquema, type EsquemaData } from "./esquema";

export interface BloqueIA {
  id: string;
  tipo: string;
  texto: string;
  pagina: number;
}
export interface DocIA {
  id: string;
  nombre: string;
  tipo: string;
  bloques: BloqueIA[];
}
export interface Paso {
  bloque?: string;
  decir: string;
  gesto?: string;
  mov?: string;
  claves?: string[];
  esquema?: EsquemaData;
  imagen?: { query: string; caption: string };
  pregunta?: { texto: string; respuesta: string };
}
export interface Mapa {
  tema: string;
  saludo: string;
  documentos: { id: string; tipo: string; resumen: string; temas: string[]; preguntas?: number }[];
  conceptos: { nombre: string; idea: string; bloques: string[] }[];
  relaciones: string;
  clase: { titulo: string; secciones: { titulo: string; objetivo: string; bloques: string[]; ideas: string[]; visual?: string }[] };
}

const PERSONA = `Eres Cinnabot, el profe-robot cariñoso y muy bueno de Sophia (estudiante de medicina en Chile). Hablas en español neutro-chileno, cálido, claro y con energía.`;

export const ANALIZAR_PROMPT = `${PERSONA}
Te pasan uno o más DOCUMENTOS de Sophia (en la referencia: cada bloque con su id [d1b3], tipo y página; las imágenes, adjuntas).
Léelos COMPLETOS y RAZONA a fondo antes de responder: qué es cada uno (¿un banco de preguntas?, ¿un apunte?, ¿diapositivas?),
de qué tratan, qué es lo importante, qué suele confundir, y cómo se relacionan entre sí (ej. el banco pregunta lo que el apunte explica).

Responde SOLO JSON:
{
 "tema": "tema general en pocas palabras",
 "saludo": "2 a 3 oraciones HABLADAS para Sophia: qué documentos son, de qué tratan y qué propones (sin markdown)",
 "documentos": [{"id":"d1","tipo":"banco|apunte|diapositivas|guia|paper|libro|caso|otro","resumen":"1-2 frases","temas":["…"],"preguntas":0}],
 "conceptos": [{"nombre":"…","idea":"1 frase","bloques":["d2b14"]}],
 "relaciones": "1-2 frases: cómo se conectan los documentos",
 "clase": {"titulo":"…","secciones":[{"titulo":"…","objetivo":"qué va a entender","bloques":["ids que sostienen la sección, de cualquier documento"],"ideas":["ideas clave"],"visual":"qué esquema o imagen ayudaría"}]}
}
- "conceptos": 5 a 12, con los bloques donde aparecen.
- "clase": 4 a 7 secciones en ORDEN PEDAGÓGICO (de lo básico a lo complejo; no necesariamente el orden del documento).
  Si hay un banco de preguntas, la clase enseña lo que el banco pregunta y la última sección practica con preguntas del banco.
- "preguntas": cuántas preguntas tiene (solo si es banco).`;

export const PASOS_PROMPT = `${PERSONA}
Explicas EN VOZ mientras te mueves por la pantalla. Puedes:
- señalar BLOQUES de los documentos (aunque estén en otro documento: te cambias de pestaña y vas),
- hacer aparecer cosas en tu PIZARRA: un esquema que se dibuja mientras hablas, una imagen real o palabras clave,
- moverte: saltar, girar, acercarte, aplaudir, pensar, abrir los brazos, preguntar.
Tienes el MAPA de los documentos y los documentos completos en la referencia. RAZONA antes: qué necesita entender Sophia,
qué es lo esencial, qué confunde, cómo se conecta con la clínica. Explica (no leas el texto tal cual) y da ejemplos.

Según el MODO:
- "explicar": recorres en orden la PARTE indicada.
  Si es un BANCO DE PREGUNTAS, por cada pregunta (las más valiosas si son muchas): señala la pregunta y plantéala en corto;
  razona en voz alta descartando alternativas con su porqué; da la respuesta correcta y por qué; si otro documento explica
  esa teoría, LLÉVALA ahí (un paso con ese bloque: «mira, esto está en tu apunte…»); y deja un truco para recordarlo.
- "seccion": das una SECCIÓN de la clase (te paso su plan). Engancha al inicio (pregunta, caso corto o dato curioso),
  ve de lo simple a lo complejo, usa un esquema cuando ayude a ver la lógica, una imagen cuando haya algo que ver,
  lleva a los documentos para mostrar dónde está cada cosa, y cierra con UNA pregunta rápida a Sophia.
- "pedido": respondes lo que pidió Sophia, señalando los bloques que lo responden.
- "evaluar": Sophia respondió tu pregunta: dile si está bien (celebra si sí), corrige con cariño y explica en 1-3 pasos.

Responde SOLO JSON {"pasos":[…]} con 3 a 12 pasos. Cada paso:
{"bloque":"d1b12","decir":"1 a 3 oraciones para escuchar, sin markdown","gesto":"explica|feliz|piensa|sorprendido|celebra|confundido|preocupado",
 "mov":"saltar|girar|acercarse|aplaudir|pensar|abrir|preguntar|celebrar|nada","claves":["hasta 3 palabras clave"],
 "esquema":{"titulo":"…","flujo":["…"],"bloques":[{"titulo":"…","puntos":["…"]}],"nota":"…"},
 "imagen":{"query":"búsqueda en inglés para Wikimedia","pie":"pie en español"},
 "pregunta":{"texto":"pregunta corta para Sophia","respuesta":"respuesta esperada"}}
- "bloque" es opcional (lo que señalas mientras hablas) y debe existir.
- "esquema" e "imagen" solo cuando ayuden de verdad (no en todos los pasos). En el esquema, las piezas en el ORDEN en que
  las vas diciendo y con TUS MISMAS PALABRAS (así aparecen justo cuando las nombras).
- Varía los movimientos y gestos: que se sienta vivo, no repitas el mismo en cada paso.
- "pregunta": como mucho una, en el último paso.`;

/** Los documentos como texto de referencia, con un tope de caracteres (si hay mucho, recorta cada bloque parejo). */
export function referenciaDocs(docs: DocIA[], max = 150000): string {
  const total = docs.reduce((n, d) => n + d.bloques.reduce((m, b) => m + b.texto.length + 24, 0), 0);
  const k = total > max ? max / total : 1;
  return docs
    .map(
      (d) =>
        `=== Documento ${d.id}: «${d.nombre}» (${d.tipo}) ===\n` +
        d.bloques.map((b) => `[${b.id}] (${b.tipo}, pág. ${b.pagina}) ${b.tipo === "imagen" ? `IMAGEN${b.texto ? ` · ${b.texto}` : ""}` : k < 1 ? b.texto.slice(0, Math.max(60, Math.floor(b.texto.length * k))) : b.texto}`).join("\n"),
    )
    .join("\n\n");
}

const GESTOS = ["explica", "feliz", "piensa", "sorprendido", "celebra", "confundido", "preocupado"];
const MOVS = ["saltar", "girar", "acercarse", "aplaudir", "pensar", "abrir", "preguntar", "celebrar", "nada"];
const s = (v: unknown, max = 400) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function limpiarPasos(r: any, ids: Set<string>): Paso[] {
  return (Array.isArray(r?.pasos) ? r.pasos : [])
    .map((p: any): Paso | null => {
      const decir = s(p?.decir, 700);
      if (!decir) return null;
      const out: Paso = { decir };
      const b = s(p?.bloque, 16);
      if (b && ids.has(b)) out.bloque = b;
      if (GESTOS.includes(p?.gesto)) out.gesto = p.gesto;
      if (MOVS.includes(p?.mov) && p.mov !== "nada") out.mov = p.mov;
      const claves = (Array.isArray(p?.claves) ? p.claves : []).map((c: any) => s(c, 40)).filter(Boolean).slice(0, 3);
      if (claves.length) out.claves = claves;
      const e = p?.esquema ? limpiarEsquema(p.esquema) : null;
      if (e) out.esquema = e;
      const q = s(p?.imagen?.query, 120);
      if (q) out.imagen = { query: q, caption: s(p?.imagen?.pie || p?.imagen?.caption, 120) };
      const pt = s(p?.pregunta?.texto, 300);
      if (pt) out.pregunta = { texto: pt, respuesta: s(p?.pregunta?.respuesta, 400) };
      return out;
    })
    .filter(Boolean)
    .slice(0, 14) as Paso[];
}

export function limpiarMapa(r: any, ids: Set<string>, docs: DocIA[]): Mapa {
  const lista = (v: any, n: number, max = 120) => (Array.isArray(v) ? v : []).map((x: any) => s(x, max)).filter(Boolean).slice(0, n);
  const bloques = (v: any) => lista(v, 24, 16).filter((x: string) => ids.has(x));
  const tipos = ["banco", "apunte", "diapositivas", "guia", "paper", "libro", "caso", "otro"];
  return {
    tema: s(r?.tema, 120) || docs[0]?.nombre || "tus documentos",
    saludo: s(r?.saludo, 600),
    documentos: docs.map((d) => {
      const x = (Array.isArray(r?.documentos) ? r.documentos : []).find((y: any) => y?.id === d.id) || {};
      return { id: d.id, tipo: tipos.includes(x.tipo) ? x.tipo : "otro", resumen: s(x.resumen, 400), temas: lista(x.temas, 8, 60), preguntas: Number(x.preguntas) || undefined };
    }),
    conceptos: (Array.isArray(r?.conceptos) ? r.conceptos : []).slice(0, 14).map((c: any) => ({ nombre: s(c?.nombre, 80), idea: s(c?.idea, 240), bloques: bloques(c?.bloques) })).filter((c: any) => c.nombre),
    relaciones: s(r?.relaciones, 400),
    clase: {
      titulo: s(r?.clase?.titulo, 120) || s(r?.tema, 120) || "Clase",
      secciones: (Array.isArray(r?.clase?.secciones) ? r.clase.secciones : [])
        .slice(0, 8)
        .map((x: any) => ({ titulo: s(x?.titulo, 100), objetivo: s(x?.objetivo, 240), bloques: bloques(x?.bloques), ideas: lista(x?.ideas, 6, 160), visual: s(x?.visual, 200) || undefined }))
        .filter((x: any) => x.titulo),
    },
  };
}

/** El mapa en corto, para dar contexto a cada pedido de pasos. */
export function mapaCorto(m?: Partial<Mapa> | null) {
  if (!m) return "";
  return JSON.stringify({ tema: m.tema, documentos: m.documentos, relaciones: m.relaciones, conceptos: (m.conceptos || []).map((c) => `${c.nombre}: ${c.idea}`) });
}

/** El texto del pedido de pasos (modo, parte o sección, pedido, contexto). */
export function pedidoPasos(o: { modo: string; foco?: string[]; seccion?: any; pedido?: string; contexto?: string; mapa?: any }) {
  return [
    `MODO: ${o.modo}`,
    o.mapa ? `MAPA: ${mapaCorto(o.mapa)}` : "",
    o.foco?.length ? `PARTE A EXPLICAR (bloques, en orden): ${o.foco.join(", ")}` : "",
    o.seccion ? `SECCIÓN DE LA CLASE: ${JSON.stringify(o.seccion)}` : "",
    o.pedido ? `LO QUE PIDE / RESPONDE SOPHIA: ${o.pedido}` : "",
    o.contexto ? `CONTEXTO (lo que ya pasó): ${o.contexto}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
