/**
 * Tareas de IA del portal (chat, flashcards, quiz, examen, transcripción, apuntes, PubMed, imágenes).
 * Es código "puro": se ejecuta igual en el servidor (Express / Netlify Function) y en el navegador.
 */
import { generate, generateStream, type AiRequest, parseJsonLoose, transcribeAudio, synthesizeSpeech, AiUnavailableError, type AiMessage, type AiPart } from "./ai";
import { CINNABOT_SYSTEM_PROMPT, CINNABOT_COMPACT_PROMPT, VISUAL_PROMPT } from "./prompts";

export class TaskError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/* ------------------------------ utilidades ------------------------------ */
export const hashText = (s: string) => {
  let h1 = 5381;
  let h2 = 52711;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = (h1 * 33) ^ c;
    h2 = (h2 * 33) ^ c;
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + s.length.toString(36);
};
const clamp = (n: unknown, min: number, max: number, def: number) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : def;
};
const str = (v: unknown, def = "", max = 4000) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : def);
const dataUrlToInline = (raw: string, fallbackMime = "image/jpeg") => {
  const m = raw.match(/^data:([a-zA-Z0-9/+.\-_]+)(?:;[^,]*)?;base64,([\s\S]+)$/);
  return m ? { mime: m[1], data: m[2] } : { mime: fallbackMime, data: raw };
};
export function decodeB64Utf8(b64: string): string {
  if (typeof Buffer !== "undefined") return Buffer.from(b64, "base64").toString("utf-8");
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/* ------------------------------ mensajes del chat ------------------------------ */
const HISTORY_LIMIT = 14; // últimos mensajes que se envían (ahorra tokens)
const OLD_DOC_CHARS = 3000;
const LAST_DOC_CHARS = 60000;

export function buildChatMessages(raw: any[]): AiMessage[] {
  const recent = raw.slice(-HISTORY_LIMIT);
  let lastUser = -1;
  recent.forEach((m, i) => {
    if (m?.role !== "assistant") lastUser = i;
  });

  const out: AiMessage[] = recent.map((m, idx) => {
    const isLast = idx === lastUser;
    const parts: AiPart[] = [];
    let text = typeof m?.content === "string" ? m.content : "";
    const cap = isLast ? LAST_DOC_CHARS : OLD_DOC_CHARS;

    const file = typeof m?.imageBase64 === "string" ? m.imageBase64.trim() : "";
    if (file) {
      if (file.startsWith("data:text/plain")) {
        const mt = file.match(/data:text\/plain;name=([^;]+);type=([^;]+);base64,([\s\S]+)/);
        if (mt) {
          try {
            const doc = decodeB64Utf8(mt[3]).slice(0, cap);
            text = `[DOCUMENTO ADJUNTO (${mt[2].toUpperCase()}: "${decodeURIComponent(mt[1])}")]:\n${doc}\n[FIN DEL DOCUMENTO]\n\n${text}`;
          } catch {}
        }
      } else if (!file.includes("placeholder=true") && file.length >= 200) {
        if (isLast) {
          const isPdf = file.startsWith("data:application/pdf") || file.includes(";base64,JVBERi0") || m.imageMime === "application/pdf";
          const inline = dataUrlToInline(file, isPdf ? "application/pdf" : m.imageMime || "image/jpeg");
          if (isPdf) inline.mime = "application/pdf";
          if (inline.data.length >= 200) parts.push({ inline });
        } else {
          text = `[Archivo adjunto en un mensaje anterior]\n${text}`;
        }
      }
    }
    if (typeof m?.extractedText === "string" && m.extractedText.trim()) {
      text = `[DOCUMENTO ADJUNTO (${String(m.fileType || "DOC").toUpperCase()}: "${m.fileName || "documento"}")]:\n${m.extractedText.trim().slice(0, cap)}\n[FIN DEL DOCUMENTO]\n\n${
        text || "Analiza minuciosamente este documento clínico / guía adjunta."
      }`;
    }
    if (isLast && typeof m?.sourcesContext === "string" && m.sourcesContext.trim()) {
      // Fragmentos de las páginas y apuntes de Sophia (Cinnabot conectado a sus fuentes)
      text = `${m.sourcesContext.trim().slice(0, 7000)}\n\nPregunta de Sophia:\n${text}`;
    }
    if (text.trim()) parts.push({ text });
    else if (!parts.length) parts.push({ text: "Analiza detalladamente este archivo médico adjunto con rigor clínico, paso a paso." });
    return { role: m?.role === "assistant" ? "assistant" : "user", parts };
  });

  while (out.length && out[0].role === "assistant") out.shift(); // las APIs exigen empezar por el usuario
  return out;
}

const userMsg = (text: string): AiMessage[] => [{ role: "user", parts: [{ text }] }];

/* ============================================================================
 * TAREAS
 * ========================================================================== */
/* ------------------------------------------------------------------
 * ¿Quién responde? Las preguntas simples las responde Groq (gratis y rapidísimo);
 * las que piden explicar, comparar, diagramas, imágenes o leer la app completa, Claude Haiku (de pago, mejor).
 * Si la elegida falla, siguen las demás.
 * ------------------------------------------------------------------ */
const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const NEEDS_HAIKU =
  /\b(explica\w*|por ?que|mecanismo\w*|fisiopat\w*|patogen\w*|como (funciona|se produce|actua|se forma|se regula|ocurre)|compar\w*|diferencia\w*|relacion\w*|esquema\w*|diagrama\w*|muestra\w*|imagen\w*|caso clinico|casos clinicos|diagnostico diferencial|algoritmo|paso a paso|resum\w*|integr\w*|analiz\w*|desarroll\w*|en detalle|profundiz\w*|interpret\w*|razona\w*|justifica\w*)\b/;

export type Brain = { prefer: "anthropic" | "groq"; why: string };
export function pickBrain(opts: { text: string; thinking?: boolean; reference?: boolean; attachment?: boolean }): Brain {
  const t = sinTildes(opts.text || "");
  if (opts.thinking) return { prefer: "anthropic", why: "modo pensar a fondo" };
  if (opts.reference) return { prefer: "anthropic", why: "lee la app completa" };
  if (opts.attachment) return { prefer: "anthropic", why: "trae imagen o PDF" };
  const m = t.match(NEEDS_HAIKU);
  if (m) return { prefer: "anthropic", why: `pide «${m[0]}»` };
  if (t.length > 220) return { prefer: "anthropic", why: "pregunta larga" };
  return { prefer: "groq", why: "pregunta simple" };
}

const lastUserText = (msgs: any[]) => {
  const u = [...msgs].reverse().find((m) => m?.role !== "assistant");
  return String(u?.content || "");
};
const hasAttachment = (msgs: any[]) => {
  const u = [...msgs].reverse().find((m) => m?.role !== "assistant") || {};
  return !!(u.imageBase64 || u.pdfBase64 || u.fileBase64 || u.fileName || u.extractedText || (Array.isArray(u.attachments) && u.attachments.length));
};

/** Arma el pedido del chat (lo usan la respuesta normal y la "en vivo"). */
export function chatRequest(body: any): AiRequest {
  const { messages, highThinking = false, topic = "Medicina General" } = body || {};
  if (!Array.isArray(messages) || !messages.length) throw new TaskError(400, "messages array is required");
  const topicLine = `\nTema de la sesión actual: ${str(topic, "Medicina General", 120)}`;
  // Material completo de la app abierta (preguntas amplias o cuando la búsqueda no encontró bastante)
  const ref = typeof body?.reference === "string" ? body.reference.slice(0, 400_000).trim() : "";
  return {
    system: CINNABOT_SYSTEM_PROMPT + VISUAL_PROMPT + topicLine,
    systemCompact: CINNABOT_COMPACT_PROMPT + topicLine,
    reference: ref
      ? `[MATERIAL COMPLETO DE LA APP DE ESTUDIO "${str(topic, "", 120)}"]\n${ref}\n[FIN DEL MATERIAL]\nResponde basándote en este material; nombra la sección de donde sale cada dato. Si algo no está, dilo y completa con conocimiento médico general.`
      : undefined,
    prefer: pickBrain({ text: lastUserText(messages), thinking: !!highThinking, reference: !!ref, attachment: hasAttachment(messages) }).prefer,
    messages: buildChatMessages(messages),
    tier: "smart",
    thinking: !!highThinking,
    reasoning: highThinking ? "high" : "low", // el chat normal gasta pocos tokens; el modo profundo sí razona
    maxTokens: highThinking ? 4096 : 2800,
    temperature: 0.5,
  };
}

export async function chatTask(body: any) {
  const r = await generate(chatRequest(body));
  return { text: r.text || "Lo siento, no pude generar una respuesta médica en este momento.", model: r.model, provider: r.provider };
}

/** Chat "en vivo": onText recibe cada trozo de texto a medida que Cinnabot lo escribe. */
export async function chatStreamTask(body: any, onText: (t: string) => void) {
  const r = await generateStream(chatRequest(body), onText);
  return { model: r.model, provider: r.provider };
}

export async function flashcardsTask(body: any) {
  const topic = str(body?.topic, "Farmacología y Fisiología", 200);
  const count = clamp(body?.count, 1, 12, 4);
  const prompt = `Genera ${count} flashcards de estudio médico de alto rendimiento para el tema "${topic}".
Responde estrictamente en formato JSON válido con este formato:
{"flashcards":[{"id":"1","question":"¿Pregunta o concepto clave?","answer":"Respuesta precisa y resumida con perlas clínicas.","mnemonic":"Mnemotecnia útil (opcional o breve)","tag":"Subtema"}]}
No agregues texto fuera del JSON. Todo en español.`;
  const r = await generate({ system: CINNABOT_COMPACT_PROMPT, messages: userMsg(prompt), json: true, tier: "smart", maxTokens: 2500, temperature: 0.6 });
  const data = parseJsonLoose<any>(r.text, { flashcards: [] });
  return Array.isArray(data) ? { flashcards: data } : data;
}

export async function quizTask(body: any) {
  const topic = str(body?.topic, "Casos Clínicos y Fisiopatología", 200);
  const count = clamp(body?.count, 1, 8, 3);
  const prompt = `Genera ${count} preguntas de opción múltiple estilo ENARM / USMLE Step 1 para el tema "${topic}".
Cada pregunta debe incluir un caso clínico corto, 4 opciones (A, B, C, D), el índice de la opción correcta (0, 1, 2 o 3) y una explicación médica clara.
Responde estrictamente en formato JSON:
{"quiz":[{"id":"1","vignette":"Paciente de 4 años acude a urgencias pediátricas por...","question":"¿Cuál es el diagnóstico o manejo más indicado?","options":["Opción A","Opción B","Opción C","Opción D"],"correctIndex":1,"explanation":"Explicación del mecanismo correcto y descarte de las otras opciones."}]}
Todo en español.`;
  const r = await generate({ system: CINNABOT_COMPACT_PROMPT, messages: userMsg(prompt), json: true, tier: "smart", maxTokens: 3000, temperature: 0.5 });
  const data = parseJsonLoose<any>(r.text, { quiz: [] });
  return Array.isArray(data) ? { quiz: data } : data;
}

export async function comprehensiveTestTask(body: any) {
  const topic = str(body?.topic, "Medicina General", 200);
  const total = clamp(body?.count, 1, 30, 10);
  const sessionContext = str(body?.sessionContext, "", 3000);
  const previous: string[] = Array.isArray(body?.previousQuestions) ? body.previousQuestions.slice(0, 30).map((q: any) => String(q).slice(0, 200)) : [];
  const prevPrompt = previous.length ? `\nPREGUNTAS PREVIAS QUE NO DEBES REPETIR (genera casos y subtemas 100% distintos):\n${previous.map((q, i) => `${i + 1}. ${q}`).join("\n")}\n` : "";

  const BATCH = 5;
  const sizes: number[] = [];
  for (let left = total; left > 0; left -= BATCH) sizes.push(Math.min(BATCH, left));

  const runBatch = async (n: number, idx: number): Promise<any[]> => {
    const prompt = `Actúa como profesor examinador médico senior (estilo USMLE / ENARM / Pediatría) para la Dra. Sophia Ruiz.
Genera ${n} preguntas de opción múltiple de alto rendimiento sobre: "${topic}".${sessionContext ? `\nContexto y temas clave:\n${sessionContext}` : ""}${prevPrompt}
Reglas: exactamente ${n} preguntas clínicas desafiantes; cada una con "id", "vignette" (paciente: edad, antecedentes, hallazgos), "question", "options" (4: "A) ...", "B) ...", "C) ...", "D) ..."), "correctIndex" (0-3), "explanation" (concisa) y "topic" (subtema). Lote ${idx + 1}: varía los subtemas.
Responde estrictamente en JSON: {"questions":[{"id":"1","vignette":"...","question":"...","options":["A) ...","B) ...","C) ...","D) ..."],"correctIndex":0,"explanation":"...","topic":"${topic}"}]}
Todo en español.`;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await generate({ messages: userMsg(prompt), json: true, tier: "smart", temperature: 0.3, maxTokens: 3200 });
        const parsed = parseJsonLoose<any>(r.text, {});
        const qs = Array.isArray(parsed) ? parsed : parsed.questions;
        if (Array.isArray(qs) && qs.length) return qs;
      } catch (err) {
        if (err instanceof AiUnavailableError && attempt === 1) throw err;
      }
    }
    return [];
  };

  // concurrencia 2: rápido, pero sin reventar el límite por minuto del plan gratis
  const results: any[][] = new Array(sizes.length);
  let next = 0;
  let unavailable: AiUnavailableError | null = null;
  await Promise.all(
    Array.from({ length: Math.min(2, sizes.length) }, async () => {
      while (next < sizes.length) {
        const i = next++;
        try {
          results[i] = await runBatch(sizes[i], i);
        } catch (err) {
          if (err instanceof AiUnavailableError) unavailable = err;
          results[i] = [];
        }
      }
    })
  );

  const seen = new Set<string>();
  const questions = results.flat().filter((q) => {
    const k = String(q?.question || "").toLowerCase().trim();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return Array.isArray(q.options) && q.options.length >= 2;
  });
  if (!questions.length && unavailable) throw unavailable;
  questions.forEach((q, i) => (q.id = String(i + 1)));
  return { title: `Examen de Repaso Clínico: ${topic}`, topic, totalQuestions: questions.length, questions };
}

export async function transcribeTask(body: any) {
  const { images, documentsText = [] } = body || {};
  const subject = str(body?.subject, "Medicina", 80);
  const title = str(body?.title, "", 120);
  const hasImages = Array.isArray(images) && images.length > 0;
  const hasDocs = Array.isArray(documentsText) && documentsText.length > 0;
  if (!hasImages && !hasDocs) throw new TaskError(400, "Se requiere al menos un archivo (imagen, PDF, DOCX o texto) para transcribir");

  const parts: AiPart[] = [];
  const textAttachments: string[] = [];
  if (hasImages)
    for (const f of images.slice(0, 12)) {
      if (typeof f !== "string" || !f.trim()) continue;
      if (f.startsWith("data:text/")) {
        try {
          textAttachments.push(decodeB64Utf8(f.replace(/^data:[^,]*,/, "")).slice(0, 40000));
        } catch {}
      } else {
        const isPdf = f.startsWith("data:application/pdf") || f.includes(";base64,JVBERi0");
        const inline = dataUrlToInline(f);
        inline.mime = isPdf ? "application/pdf" : inline.mime.startsWith("image/") ? inline.mime : "image/jpeg";
        parts.push({ inline });
      }
    }
  if (hasDocs)
    for (const d of documentsText.slice(0, 10))
      if (d?.text) textAttachments.push(`[DOCUMENTO (${d.type || "DOC"}: "${d.name || "documento"}")]:\n${String(d.text).slice(0, 40000)}\n[FIN DOCUMENTO]`);

  const ctx = textAttachments.length ? `\n\nCONTENIDO DE DOCUMENTOS ADJUNTOS:\n${textAttachments.join("\n\n---\n\n")}\n\n` : "";
  const instruction = `Actúa como médico especialista y profesor universitario para la Dra. Sophia Ruiz.
Analiza TODOS los archivos adjuntos (fotos de clase, diapositivas, PDFs, Word, guías, esquemas o notas manuscritas).${ctx}
REGLAS: 1) Cobertura total: no omitas clasificaciones, valores, rangos normales, criterios, dosis, fórmulas, excepciones ni red flags. 2) Reescritura de alto rendimiento: viñetas concisas, causa-efecto con → ⇒ ⇌, **negritas** en conceptos diana, ↑/↓ para cambios, letras griegas y iones (O₂, Na⁺, Ca²⁺). KaTeX ($...$) solo para ecuaciones complejas.
ESTRUCTURA (Markdown): # Título · ## 1. Definición y Conceptos Cardinales · ## 2. Mecanismos Fisiopatológicos (paso a paso con →) · ## 3. Semiología, Signos y Criterios Diagnósticos · ## 4. Laboratorio, Valores Normales y Fórmulas · ## 5. 💡 Perlas Clínicas y Banderas Rojas.
Responde estrictamente en JSON: {"title":"título específico del tema (nunca nombres de archivo)","subject":"${subject}","tags":["${subject}","Resumen High-Yield","Clínica"],"content":"# Título\\n\\n## 1. ...","mnemonicTitle":"...","mnemonicItems":[{"letter":"L","word":"Liberación"}],"comparisonTable":{"headers":["Parámetro","Hallazgo Clave","Significado Clínico"],"rows":[["PaO2","80-100 mmHg","Presión arterial de oxígeno"]]}}`;
  parts.push({ text: instruction });

  const r = await generate({ system: CINNABOT_COMPACT_PROMPT, messages: [{ role: "user", parts }], json: true, tier: "smart", maxTokens: 6000, temperature: 0.3 });
  let data = parseJsonLoose<any>(r.text, null);
  if (!data || typeof data !== "object")
    data = { title: title || "Apunte Transcrito con IA", subject, tags: [subject, "Fotos de Clase", "Transcripción IA"], content: r.text || "Contenido extraído de las fotos." };
  if (typeof data.content === "string") data.content = data.content.replace(/\\n/g, "\n");
  return data;
}

export async function generateImageTask(body: any) {
  const prompt = str(body?.prompt, "", 400);
  const topic = str(body?.topic, "Medicina", 80);
  if (!prompt) throw new TaskError(400, "prompt is required");
  let refined = prompt;
  try {
    const r = await generate({
      messages: userMsg(`You are an expert medical illustrator (Netter, Sobotta, Guyton). Write ONE detailed English prompt for a professional medical illustration or physiological diagram.
Request: "${prompt}". Topic: "${topic}".
Anatomy: exact landmarks and proportions, realistic textures, clean studio light, neutral grey/white background, atlas standard. Physiology/curve: labeled axes, color-coded lines, clean scientific typography.
Return ONLY the English prompt, no quotes or explanations.`),
      tier: "fast",
      maxTokens: 220,
      temperature: 0.5,
      cacheKey: "img:" + hashText(prompt + topic),
      cacheTtlMs: 24 * 3600_000,
    });
    if (r.text.trim().length > 10) refined = r.text.trim().replace(/^["']|["']$/g, "");
  } catch {}
  const seed = Math.floor(Math.random() * 999999);
  return { url: `https://image.pollinations.ai/prompt/${encodeURIComponent(refined)}?width=1024&height=1024&model=flux&nologo=true&enhance=true&seed=${seed}`, prompt: refined };
}

export async function fullNoteTask(body: any) {
  const subject = str(body?.subject, "Semiología", 80);
  const topic = str(body?.topic, "Focos de Auscultación y Soplos Cardíacos", 200);
  const focusArea = str(body?.focusArea, "Clínico y Semiología", 120);
  const prompt = `Actúa como profesor médico senior y tutor clínico para la Dra. Sophia Ruiz (medicina, orientación pediátrica).
Genera un APUNTE MÉDICO COMPLETO DE ALTO RENDIMIENTO (1 página) para la materia "${subject}", subtema "${topic}", enfoque "${focusArea}".
Debe incluir: 1) Definición y mecanismo fisiopatológico/molecular, 2) Semiología y examen físico, 3) Manejo diagnóstico y farmacológico clave, 4) Mnemotecnia con siglas desglosadas, 5) Tabla comparativa de diferenciales o fármacos, 6) 💡 Perlas de examen y red flags pediátricas.
Responde estrictamente en JSON: {"title":"${topic}","subject":"${subject}","tags":["${subject}","Clínica"],"content":"Markdown con subtítulos y viñetas (mínimo 400 palabras)","mnemonicTitle":"...","mnemonicItems":[{"letter":"L","word":"Letra y significado clínico"}],"comparisonTable":{"headers":["Parámetro","Cuadro A","Cuadro B"],"rows":[["Fisiopatología","...","..."]]}}
Todo en español.`;
  const r = await generate({ system: CINNABOT_SYSTEM_PROMPT, systemCompact: CINNABOT_COMPACT_PROMPT, messages: userMsg(prompt), json: true, tier: "smart", maxTokens: 4500, temperature: 0.4 });
  const note = parseJsonLoose<any>(r.text, null) || { title: topic, subject, tags: [subject], content: r.text || "No se pudo generar el formato estructurado." };
  return { note };
}

export async function enhanceNoteTask(body: any) {
  const title = str(body?.title, "Apunte", 200);
  const content = str(body?.content, "", 30000);
  const action = str(body?.action, "summary", 20);
  if (!content) throw new TaskError(400, "content is required");
  const prompt =
    action === "mnemonic"
      ? `A partir de esta nota médica titulada "${title}":\n${content}\n\nCrea 2 mnemotecnias memorables y reglas de oro clínicas para recordar los puntos más difíciles. Explica cada letra con claridad pedagógica en español.`
      : action === "table"
      ? `A partir de esta nota médica titulada "${title}":\n${content}\n\nGenera una tabla comparativa clara en formato Markdown con columnas clave para diferenciar diagnósticos, fases o fármacos relacionados en español.`
      : `Resume y estructura esta nota médica titulada "${title}":\n${content}\n\nIncluye: 1) Definición clave, 2) Mecanismos / Fisiopatología, 3) Perlas clínicas de examen en español.`;
  const r = await generate({
    system: CINNABOT_SYSTEM_PROMPT,
    systemCompact: CINNABOT_COMPACT_PROMPT,
    messages: userMsg(prompt),
    tier: "smart",
    maxTokens: 2500,
    temperature: 0.4,
    cacheKey: "enh:" + hashText(action + title + content),
    cacheTtlMs: 3600_000,
  });
  return { result: r.text, provider: r.provider, cached: !!r.cached };
}

/* ------------------------------ PubMed ------------------------------ */
const looksSpanish = (t: string) =>
  /[áéíóúñ¿¡]/i.test(t) || /\b(de|del|la|el|los|las|en|con|para|por|y|una?|que|pediatri[ac]|ni[ñn]os?|enfermedad|tratamiento|diagn[oó]stico)\b/i.test(t);

async function getJson(url: string) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(`NCBI respondió ${r.status}`);
    return (await r.json()) as any;
  } finally {
    clearTimeout(t);
  }
}

export async function pubmedTask(params: { term?: string; query?: string; limit?: unknown; translate?: unknown }) {
  const term = str(params.term || params.query, "pediatric semiology", 200);
  const retmax = clamp(params.limit, 1, 20, 8);
  const translate = params.translate !== false && params.translate !== "false";

  let english = term;
  if (looksSpanish(term)) {
    try {
      const r = await generate({
        messages: userMsg(`Traduce este término de búsqueda médica del español al inglés óptimo para PubMed (ej: "insuficiencia cardiaca pediatrica" -> "pediatric heart failure"): "${term}". Devuelve ÚNICAMENTE los términos en inglés, sin comillas.`),
        tier: "fast",
        maxTokens: 40,
        temperature: 0,
        cacheKey: "pmq:" + hashText(term.toLowerCase()),
        cacheTtlMs: 7 * 24 * 3600_000,
      });
      const q = r.text.trim().replace(/^["']|["'.]$/g, "");
      if (q.length > 2 && q.length < 90) english = q;
    } catch {}
  }

  const base = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
  const searchData = await getJson(`${base}/esearch.fcgi?db=pubmed&term=${encodeURIComponent(english)}&retmode=json&retmax=${retmax}&sort=pub_date&tool=portal-sophia`);
  const ids: string[] = searchData?.esearchresult?.idlist || [];
  if (!ids.length) return { articles: [], total: 0, originalQuery: term, term, searchEnglishQuery: english };

  const summary = await getJson(`${base}/esummary.fcgi?db=pubmed&id=${ids.join(",")}&retmode=json&tool=portal-sophia`);
  const result = summary?.result || {};
  const raw = ids
    .map((id) => {
      const it = result[id];
      if (!it) return null;
      return {
        id: `pmid-${id}`,
        pmid: id,
        title: String(it.title || "Artículo médico sin título").replace(/<[^>]+>/g, "").replace(/&lt;.*?&gt;/g, ""),
        authors: (it.authors || []).map((a: any) => a.name).slice(0, 3).join(", "),
        source: it.source || "Revista Médica Internacional",
        pubdate: it.pubdate || it.epubdate || "Reciente",
        doi: (it.articleids || []).find((a: any) => a.idtype === "doi")?.value || null,
        url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
      };
    })
    .filter(Boolean) as any[];

  let articles: any[] = raw;
  if (translate && raw.length) {
    try {
      const r = await generate({
        messages: userMsg(`Traduce al español, con terminología médica formal, estos títulos de PubMed y resume en 1 línea lo que aporta cada estudio.
${JSON.stringify(raw.map((a) => ({ id: a.id, title: a.title, source: a.source })))}
Responde estrictamente en JSON: [{"id":"pmid-...","titleEs":"título en español","clinicalSummaryEs":"resumen de 1 línea"}]`),
        json: true,
        tier: "fast",
        maxTokens: 2200,
        temperature: 0.1,
        cacheKey: "pmt:" + hashText(ids.join(",")),
        cacheTtlMs: 7 * 24 * 3600_000,
      });
      const parsed = parseJsonLoose<any>(r.text, []);
      const list: any[] = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.articles) ? parsed.articles : (Object.values(parsed || {}).find(Array.isArray) as any[]) || [];
      const map = new Map(list.map((t) => [t.id, t]));
      articles = raw.map((a) => {
        const t = map.get(a.id);
        return { ...a, originalTitle: a.title, title: t?.titleEs || a.title, clinicalSummary: t?.clinicalSummaryEs || undefined, isTranslated: !!t?.titleEs };
      });
    } catch (err) {
      console.warn("No se pudo traducir los títulos de PubMed:", (err as Error).message);
    }
  }
  return { articles, total: searchData?.esearchresult?.count || articles.length, term, searchEnglishQuery: english };
}


/* ============================================================================
 * MODO VOZ
 * ========================================================================== */
export const VOICE_PROMPT = `Eres Cinnabot, el tutor de medicina de Sophia (estudiante de medicina), y ahora estás HABLANDO con ella en voz alta.
Reglas para hablar:
- Responde en español, cálido y natural, como un compañero que explica bien. Tutéala.
- Sé breve: 2 a 5 oraciones (máximo ~90 palabras), salvo que te pida explícitamente más detalle.
- Tu texto se leerá en voz alta: NADA de markdown, listas, viñetas, tablas, emojis, asteriscos ni títulos. Usa oraciones completas.
- Escribe como se pronuncia cuando ayude (por ejemplo "linfocitos T", "C D cuatro" para CD4 si es ambiguo, "miligramos por kilo").
- Si te llega una IMAGEN, es una captura de lo que Sophia tiene en pantalla AHORA MISMO. Es tu fuente principal: cuando diga "mira esto", "esto", "esta parte", "aquí" o pregunte por algo puntual, búscalo EN LA IMAGEN (lee sus títulos, textos, tablas, figuras, flechas). Si hay texto seleccionado o resaltado, eso es lo que te señala. Nombra lo que ves ("en la figura de la derecha…", "donde dice…") para que sepa que lo estás mirando. Los fragmentos de apuntes son solo apoyo: no respondas con ellos si la pregunta es sobre lo que se ve. Si la imagen no alcanza a leerse, dile que acerque o agrande esa parte.
- Si te pasa fragmentos de sus apuntes o páginas, úsalos y menciona de dónde salen de forma natural ("en tu clase dice que…").
- Si no entendiste lo que dijo, pídele con amabilidad que lo repita.
- Termina, cuando tenga sentido, con una pregunta corta para seguir la conversación.
- Puedes MOSTRARLE una imagen real en la pantalla: si te pide "muéstrame…" o si ver algo ayuda mucho (anatomía, histología, radiografía, ECG, un signo clínico), agrega AL FINAL, en una línea aparte: IMAGEN: búsqueda en inglés de 2 a 5 palabras | pie corto en español. Ejemplo: IMAGEN: nephron anatomy diagram | Partes de la nefrona. Esa línea no se lee en voz alta; en lo que dices puedes decir "te dejo una imagen en pantalla". Solo una imagen por respuesta.`;

/** Convierte "data:audio/wav;base64,..." en bytes. */
function dataUrlBytes(d: string): { bytes: Uint8Array; mime: string } {
  const m = /^data:([^;,]+)(?:;[^,]*)?;base64,(.*)$/s.exec(d || "");
  if (!m) throw new TaskError(400, "Audio inválido");
  const bin = typeof atob === "function" ? atob(m[2]) : Buffer.from(m[2], "base64").toString("binary");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, mime: m[1] };
}

const normWh = (t: string) =>
  String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
/**
 * ¿Es "ruido" de Whisper y no algo que dijo Sophia? Cuando solo oye ruido o un murmullo, Whisper a veces
 * repite su propia pista (p. ej. «Clase de A…» de «Clase de Anatomía: …») o inventa frases de subtítulos.
 */
export function esRuidoDeWhisper(texto: string, pista = ""): boolean {
  const t = normWh(texto);
  if (t.length < 2) return true;
  if (/^(gracias( por ver( el video)?)?|subtitulos.*|suscribete.*|musica|nos vemos|hasta la proxima|.*amara org.*)$/.test(t) || /^\[.*\]$/.test(texto.trim())) return true;
  const p = normWh(pista);
  if (!p) return false;
  if (p.startsWith(t) || t.startsWith(p)) return true; // repitió la pista (entera o cortada: «clase de a»)
  // casi todas sus palabras salen de la pista y es corto → eco de la pista
  const tw = t.split(" ");
  const pw = new Set(p.split(" "));
  return tw.length <= 8 && tw.filter((w) => pw.has(w)).length / tw.length >= 0.8;
}

export async function voiceTranscribeTask(body: any) {
  const audio = typeof body?.audio === "string" ? body.audio : "";
  if (audio.length < 200) throw new TaskError(400, "No llegó audio");
  if (audio.length > 8_000_000) throw new TaskError(413, "El audio es demasiado largo (máximo ~2 minutos)");
  const { bytes, mime } = dataUrlBytes(audio);
  const prompt = str(body?.prompt, "", 600) || "Conversación de estudio de medicina en español: linfocitos, quimiocinas, ganglio, receptores, citoquinas.";
  const r = await transcribeAudio(bytes, mime, { language: "es", prompt });
  return { text: esRuidoDeWhisper(r.text, prompt) ? "" : r.text };
}

export async function voiceChatTask(body: any) {
  const { messages, topic = "Medicina" } = body || {};
  if (!Array.isArray(messages) || !messages.length) throw new TaskError(400, "messages array is required");
  const sys = VOICE_PROMPT + `\nTema actual: ${str(topic, "Medicina", 160)}`;
  // Claude Haiku es el cerebro también en voz (rápido y ve la pantalla); si no responde, siguen Gemini y Groq
  const r = await generate({
    system: sys,
    systemCompact: sys,
    messages: buildChatMessages(messages.slice(-10)),
    tier: "fast", // en voz manda la rapidez: con pantalla van primero los Gemini Lite (leen bien y responden en segundos)
    // Con captura de pantalla o pregunta de explicar → Haiku; si es simple → Groq (gratis). Groq no ve imágenes: con captura se lo salta.
    prefer: pickBrain({ text: lastUserText(messages), attachment: hasAttachment(messages) }).prefer,
    reasoning: "low",
    maxTokens: 450,
    temperature: 0.6,
    timeoutMs: 12000,
  });
  // "IMAGEN: búsqueda | pie" → se muestra en pantalla y no se lee
  let image: { query: string; caption: string } | undefined;
  const raw = (r.text || "").replace(/^\s*\**IMAGEN\**\s*:\s*(.+)$/gim, (_m, spec: string) => {
    const [q, cap = ""] = spec.split("|").map((x) => x.trim());
    if (!image && q) image = { query: q.slice(0, 80), caption: cap.slice(0, 120) };
    return "";
  });
  const clean = raw
    .replace(/[*_#`>|]/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
  return { text: clean || (image ? "Te dejo una imagen en pantalla." : "Perdón, no alcancé a responder. ¿Me lo repites?"), image, model: r.model, provider: r.provider };
}


export async function voiceSpeakTask(body: any) {
  const text = str(body?.text, "", 1800);
  if (!text.trim()) throw new TaskError(400, "Falta el texto");
  return synthesizeSpeech(text, str(body?.voice, "Leda", 40), str(body?.style, "", 300), Number(body?.slot) || 0, str(body?.dgVoice, "", 30).toLowerCase(), body?.deepgram !== false);
}
