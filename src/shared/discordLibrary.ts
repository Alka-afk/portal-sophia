/**
 * Discord ↔ portal: mostrar una parte de una app (foto + texto) y la biblioteca de documentos
 * (guardar lo que se manda por Discord, buscar y pedir archivos).
 */
import { findApp, resolveSection } from "../lib/claseApps";
import { addDocument, docUrl, libraryPageUrl, readDocument, searchDocs, sizeLabel, listDocs, LibraryError, type DocMeta } from "./biblioteca";
import { cfConfigured, htmlToPdf, markdownToHtml, screenshotSection } from "./cfBrowser";
import { DISCORD_MAX_UPLOAD, fetchAttachment, reply, webhook, type OutFile } from "./discordApi";
import { procesarDocumento, textoFicha } from "./bibliotecaFicha";
import { appDirectUrl, portalAppUrl, studyCatalog } from "./sophiaData";
import { SourceIndex } from "./search";

const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
export const WANTS_SHOW = /\b(muestra(me|nos)?|mostrar|ensena(me)?|foto|captura|pantallazo|abre(me)?|abrir)\b/;

/* ============================== mostrar una parte de una app ============================== */
export interface SectionView {
  app: { slug: string; nombre: string };
  partes: string[];
  resumen: boolean;
  seccion: string;
  texto: string;
  url: string; // en el portal
}

/** «muéstrame el resumen del documento 2 del lector comparado» → app, sección y su texto. */
export async function findSection(question: string): Promise<SectionView | null> {
  const { apps, frags, index } = await studyCatalog();
  const app = findApp(question, apps as any);
  if (!app) return null;
  const retrieve = (q: string, o: { only?: string[] } = {}) => {
    const hits = index.search(q, { sources: o.only ? new Set(o.only) : undefined, k: 4, perSource: 4 });
    return { citations: hits.map((h) => ({ title: h.title, section: h.section, sourceId: h.sourceId })), context: hits.map((h) => `### ${h.title}\n${h.text}`).join("\n\n") };
  };
  const r = resolveSection(question, app, frags as any, retrieve);
  let partes = r.partes;
  let texto = (r.context || "").trim();
  let seccion = r.seccion || app.nombre;
  const ids = [app.fuente, ...(app.fuentesExtra || [])].filter(Boolean) as string[];
  const mine = frags.filter((f) => ids.includes(f.sourceId));
  // «el resumen del documento 2» sin un tema concreto → el documento completo, desde el principio
  const q = sinTildes(question);
  const docN = /\b(?:documento|doc)\s*(\d{1,2})\b/.exec(q)?.[1];
  if (docN) {
    const nameWords = new Set(sinTildes(app.nombre).split(/[^a-z0-9ñ]+/));
    const topic = q
      .replace(/[^a-z0-9ñ ]+/g, " ")
      .split(" ")
      .filter((w) => w.length > 2 && !nameWords.has(w) && !/^(muestra\w*|ensena\w*|mostrar|foto|captura|resumen|resumenes|documento|doc|del|las|los|que|para|completo|entero|todo|toda|app|pagina|abre\w*|ver)$/.test(w) && !/^\d+$/.test(w));
    const docFrags = mine.filter((f) => new RegExp(`documento\\s*${docN}\\b`, "i").test(sinTildes(f.section)));
    if (docFrags.length && !topic.length) {
      const first = docFrags[0].title.split("→")[0].trim();
      partes = [first];
      seccion = docFrags[0].section;
      texto = docFrags.map((f) => `### ${f.title.replace(/\s*→\s*/g, " › ")}\n${f.text}`).join("\n\n");
    } else if (docFrags.length && !partes.some((p) => docFrags.some((f) => f.title.includes(p)))) {
      // el tema dentro de ESE documento (no en otro)
      const hit = new SourceIndex(docFrags as any).search(topic.join(" "), { k: 1, perSource: 1 })[0];
      if (hit) {
        const chapter = hit.title.split("→")[0].trim();
        const leaf = hit.title.split("→").pop()!.replace(/\(\d+\/\d+\)/, "").trim();
        partes = [leaf, chapter];
        seccion = hit.title.replace(/\s*→\s*/g, " › ");
        texto = docFrags
          .filter((f) => f.title.split("→")[0].trim() === chapter)
          .map((f) => `### ${f.title.replace(/\s*→\s*/g, " › ")}\n${f.text}`)
          .join("\n\n");
      }
    }
  }
  if (!partes.length) texto = ""; // solo nombró la app: basta la foto y el enlace
  return { app: { slug: app.slug, nombre: app.nombre }, partes, resumen: !!r.resumen, seccion, texto, url: portalAppUrl(app.slug, partes, !!r.resumen) };
}

/** Responde en Discord con la foto de la app en esa parte y todo su texto. */
export async function showSection(it: any, v: SectionView, quien: string, pregunta: string) {
  const files: OutFile[] = [];
  let nota = "";
  if (cfConfigured()) {
    try {
      files.push({ name: `${v.app.slug}.jpg`, bytes: await screenshotSection(appDirectUrl(v.app.slug), v.partes, v.resumen), mime: "image/jpeg" });
    } catch (e: any) {
      nota = `\n-# 📷 No pude sacar la foto: ${String(e?.message || e).slice(0, 140)}`;
    }
  } else nota = "\n-# 📷 Para mandar fotos de las apps falta conectar Cloudflare (CF_ACCOUNT_ID y CF_BROWSER_TOKEN en Netlify).";
  const head = `> **${quien}:** ${pregunta.slice(0, 160).replace(/\n+/g, " ")}\n### 📖 ${v.app.nombre} › ${v.seccion}\n[Abrir en el portal](<${v.url}>)${nota}\n\n`;
  const pretty = v.texto.replace(/^### (.+)$/gm, "**$1**");
  const body = v.partes.length ? pretty || "_(Esta parte no tiene texto guardado en el buscador; mira la foto o ábrela en el portal.)_" : "_Aquí tienes la app. Pídeme una parte concreta (por ejemplo «muéstrame el capítulo 2 de …») y te mando su texto._";
  const LIMIT = 8800;
  const long = head.length + body.length > LIMIT;
  if (long) files.push({ name: `${v.app.slug}-${v.seccion.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).toLowerCase() || "seccion"}.md`, bytes: new TextEncoder().encode(`# ${v.app.nombre} › ${v.seccion}\n\n${v.texto}\n`), mime: "text/markdown" });
  const shown = long ? body.slice(0, LIMIT - head.length - 200).replace(/\s+\S*$/, "") + "\n\n… _(sigue en el archivo .md adjunto, con el texto completo)_" : body;
  const full = head + shown;
  await reply(it, full + "\n-# 🌸 Cinnabot · texto de la app", files, 5);
}

/* ============================== biblioteca ============================== */
const docLine = (d: DocMeta) => `- **${d.nombre}**${d.materia ? ` · ${d.materia}` : ""} · ${sizeLabel(d.size)} · [abrir](<${docUrl(d)}>)`;

/** Título para un resumen guardado: el primer título o la primera línea. */
export function titleFromText(text: string): string {
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l && !/^-#|^>/.test(l));
  const h = lines.find((l) => /^#{1,4}\s/.test(l)) || lines[0] || "Resumen";
  return h.replace(/^#+\s*/, "").replace(/[*_`~]/g, "").replace(/\s+/g, " ").trim().slice(0, 70) || "Resumen";
}

/** Limpia una respuesta de Cinnabot antes de guardarla (sin la cita de la pregunta ni el pie). */
export function cleanAnswer(text: string): string {
  return text
    .split("\n")
    .filter((l) => !/^-#\s/.test(l.trim()))
    .join("\n")
    .replace(/^> \*\*[^*]+:\*\*.*\n+/, "")
    .trim();
}

type Att = { url: string; filename: string; content_type?: string; size?: number };

async function saveAttachments(atts: Att[], extra: { nombre?: string; materia?: string; autor: string }): Promise<{ ok: DocMeta[]; fail: string[] }> {
  const ok: DocMeta[] = [];
  const fail: string[] = [];
  for (const [i, a] of atts.slice(0, 5).entries()) {
    const bytes = await fetchAttachment(a.url, 60_000_000);
    if (!bytes) {
      fail.push(`${a.filename} (no pude descargarlo)`);
      continue;
    }
    const ext = (/\.[a-z0-9]{1,5}$/i.exec(a.filename)?.[0] || "").toLowerCase();
    const nombre = extra.nombre ? (atts.length > 1 ? `${extra.nombre} ${i + 1}` : extra.nombre) + (/\.[a-z0-9]{1,5}$/i.test(extra.nombre) ? "" : ext) : a.filename;
    try {
      ok.push(await addDocument(bytes, { nombre, tipo: a.content_type, materia: extra.materia, origen: "discord", autor: extra.autor }));
    } catch (e: any) {
      fail.push(`${a.filename} (${e?.message || "error"})`);
    }
  }
  return { ok, fail };
}

/** Texto (por ejemplo, un resumen de Cinnabot) → PDF (con Cloudflare) o, si no hay, .md */
async function saveText(text: string, extra: { nombre?: string; materia?: string; autor: string }): Promise<DocMeta> {
  const limpio = cleanAnswer(text);
  const titulo = extra.nombre?.replace(/\.(pdf|md)$/i, "") || titleFromText(limpio);
  const resumen = limpio.replace(/[#*_>`-]/g, " ").replace(/\s+/g, " ").slice(0, 500);
  if (cfConfigured()) {
    try {
      const pdf = await htmlToPdf(markdownToHtml(limpio, titulo));
      return await addDocument(pdf, { nombre: `${titulo}.pdf`, tipo: "application/pdf", materia: extra.materia, origen: "discord", autor: extra.autor, resumen });
    } catch (e) {
      if (e instanceof LibraryError) throw e;
      /* sin PDF: se guarda como texto */
    }
  }
  return addDocument(new TextEncoder().encode(`# ${titulo}\n\n${limpio}\n`), { nombre: `${titulo}.md`, tipo: "text/markdown", materia: extra.materia, origen: "discord", autor: extra.autor, resumen });
}

const savedMsg = (r: { ok: DocMeta[]; fail: string[] }) =>
  (r.ok.length ? `📚 **Guardado en la biblioteca:**\n${r.ok.map(docLine).join("\n")}` : "No pude guardar nada 😿") +
  (r.fail.length ? `\n⚠️ No se guardó: ${r.fail.join(", ")}` : "") +
  `\n-# 🌸 Cinnabot · [ver la biblioteca](<${libraryPageUrl()}>)`;

/** Después de guardar: Cinnabot lee cada archivo y cuenta qué entendió (si falla, queda pendiente para el portal). */
async function procesarYAvisar(it: any, docs: DocMeta[]) {
  for (const d of docs.slice(0, 3)) {
    try {
      const r = await procesarDocumento(d.id);
      if (r.ficha && r.meta) await webhook(it.application_id, it.token, "POST", textoFicha(r.meta, r.ficha));
    } catch (e: any) {
      console.warn("Ficha desde Discord:", e?.message);
    }
  }
}

/** Clic derecho → «Guardar en la biblioteca»: los archivos del mensaje, o su texto como PDF. */
export async function saveFromMessage(it: any) {
  const d = it.data || {};
  const m = d.resolved?.messages?.[d.target_id];
  const user = it?.member?.user || it?.user || {};
  const autor = user.global_name || user.username || "Discord";
  if (!m) return reply(it, "No pude leer ese mensaje 🥺");
  try {
    if (m.attachments?.length) {
      const r = await saveAttachments(m.attachments, { autor });
      await reply(it, savedMsg(r));
      return procesarYAvisar(it, r.ok);
    }
    const text = [m.content, ...(m.embeds || []).map((e: any) => [e.title, e.description].filter(Boolean).join("\n"))].filter(Boolean).join("\n").trim();
    if (!text) return reply(it, "Ese mensaje no tiene archivos ni texto que guardar 🥺");
    const doc = await saveText(text, { autor });
    return reply(it, savedMsg({ ok: [doc], fail: [] }) + (doc.nombre.endsWith(".md") ? "\n-# Se guardó como texto (.md). Con Cloudflare conectado se guarda como PDF." : ""));
  } catch (e: any) {
    return reply(it, `No pude guardarlo: ${e?.message || e}`);
  }
}

/** /guardar archivo:<adjunto> [nombre] [materia] */
export async function saveCommand(it: any) {
  const d = it.data || {};
  const opt = (n: string) => (d.options || []).find((o: any) => o.name === n)?.value;
  const user = it?.member?.user || it?.user || {};
  const att = d.resolved?.attachments?.[opt("archivo")];
  if (!att) return reply(it, "Adjunta el archivo en la opción «archivo» 📎");
  const r = await saveAttachments([att], { nombre: opt("nombre") ? String(opt("nombre")) : undefined, materia: opt("materia") ? String(opt("materia")) : undefined, autor: user.global_name || user.username || "Discord" });
  await reply(it, savedMsg(r));
  return procesarYAvisar(it, r.ok);
}

/** /biblioteca [buscar] */
export async function listCommand(it: any) {
  const q = String((it.data?.options || []).find((o: any) => o.name === "buscar")?.value || "").trim();
  const docs = q ? await searchDocs(q, 12) : (await listDocs()).slice(0, 12);
  const all = await listDocs();
  const head = q ? `### 📚 Biblioteca · «${q}»` : `### 📚 Biblioteca de documentos (${all.length})`;
  const body = docs.length ? docs.map(docLine).join("\n") : q ? "No encontré nada con ese nombre 🥺" : "Todavía está vacía. Guarda algo con `/guardar` o clic derecho → Apps → «Guardar en la biblioteca».";
  return reply(it, `${head}\n${body}\n-# 🌸 Cinnabot · [abrir la biblioteca](<${libraryPageUrl()}>)`);
}

/** /archivo buscar:<texto> → manda el archivo (o el enlace si pesa más de 10 MB). */
export async function fileCommand(it: any) {
  const q = String((it.data?.options || []).find((o: any) => o.name === "buscar")?.value || "").trim();
  const found = await searchDocs(q, 4);
  if (!found.length) return reply(it, `No encontré «${q}» en la biblioteca 🥺 Usa \`/biblioteca\` para ver la lista.`);
  const [d, ...otros] = found;
  const more = otros.length ? `\n\n¿Era otro? ${otros.map((o) => `[${o.nombre}](<${docUrl(o)}>)`).join(" · ")}` : "";
  const text = `📄 **${d.nombre}**${d.materia ? ` · ${d.materia}` : ""} · ${sizeLabel(d.size)}\n[Abrir en el navegador](<${docUrl(d)}>)${more}`;
  if (d.size <= DISCORD_MAX_UPLOAD) {
    const full = await readDocument(d.id);
    if (full) {
      try {
        return await reply(it, text, [{ name: d.nombre, bytes: full.bytes, mime: d.tipo }]);
      } catch (e: any) {
        if (!e?.tooLarge) throw e;
      }
    }
  }
  return reply(it, text + "\n-# Pesa más de lo que Discord deja subir: ábrelo con el enlace.");
}

/** Para /cinnabot: «resume el pdf de bioquímica de la biblioteca» → ese archivo (si es PDF o imagen). */
export async function libraryAttachmentFor(question: string): Promise<{ meta: DocMeta; bytes: Uint8Array } | null> {
  const q = sinTildes(question);
  if (!/\b(biblioteca|pdf|documento guardado|archivo guardado)\b/.test(q)) return null;
  const clean = q.replace(/\b(resume|resumen|resumeme|explica|explicame|analiza|lee|el|la|los|las|de|del|mi|mis|pdf|biblioteca|archivo|documento|que|dice)\b/g, " ");
  if (!clean.trim()) return null;
  const [d] = await searchDocs(clean, 1);
  if (!d || !/^(application\/pdf|image\/)/.test(d.tipo) || d.size > 15_000_000) return null;
  return readDocument(d.id);
}
