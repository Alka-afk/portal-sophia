/**
 * Cinnabot en Discord (sin programa encendido 24/7).
 *
 * Discord llama a https://<sitio>/api/discord cada vez que alguien usa:
 *   • /cinnabot pregunta:<texto> [imagen] [pensar]
 *   • clic derecho en un mensaje → Apps → "Preguntar a Cinnabot"  (lee ese mensaje y sus imágenes)
 *
 * Respondemos al tiro "Cinnabot está pensando…" (Discord exige respuesta en 3 s) y, después,
 * la misma IA del portal (Haiku / Groq / Gemini) escribe la respuesta editando ese mensaje.
 *
 * Variables en Netlify:
 *   DISCORD_PUBLIC_KEY  (obligatoria) clave pública de la app, para comprobar que el aviso viene de Discord
 *   DISCORD_BOT_TOKEN   (opcional)    solo para registrar los comandos al abrir /api/discord
 *   DISCORD_APP_ID      (opcional)    id de la aplicación (si falta, se saca del token)
 */
import { generate, getEnv, type AiPart, type AiRequest } from "./ai/ai";
import { CINNABOT_COMPACT_PROMPT, CINNABOT_SYSTEM_PROMPT } from "./ai/prompts";
import { pickBrain } from "./ai/tasks";
import { findAppByName, findSubject, loadGrades, loadSpace, localNow, scheduleSummary, searchStudy, subjectLine, type StudyHit } from "./sophiaData";

const API = () => (getEnv("DISCORD_API_BASE") || "https://discord.com/api/v10").replace(/\/+$/, "");
const MAX_IMG = 4_000_000;

export const DISCORD_COMMANDS = [
  {
    name: "cinnabot",
    type: 1,
    description: "Pregúntale algo a Cinnabot 🌸",
    options: [
      { type: 3, name: "pregunta", description: "¿Qué quieres saber?", required: true, max_length: 1800 },
      { type: 11, name: "imagen", description: "Una foto o captura para que la mire (opcional)", required: false },
      { type: 5, name: "pensar", description: "Pensar a fondo (más lento y más completo)", required: false },
    ],
    integration_types: [0, 1],
    contexts: [0, 1, 2],
  },
  { name: "Preguntar a Cinnabot", type: 3, integration_types: [0, 1], contexts: [0, 1, 2] },
  {
    name: "horario",
    type: 1,
    description: "Clases de Sophia: ahora, hoy, mañana o la semana 📅",
    options: [
      {
        type: 3,
        name: "cuando",
        description: "¿Qué quieres ver?",
        required: false,
        choices: [
          { name: "Ahora", value: "ahora" },
          { name: "Hoy", value: "hoy" },
          { name: "Mañana", value: "manana" },
          { name: "Toda la semana", value: "semana" },
          { name: "Recordatorios", value: "recordatorios" },
        ],
      },
    ],
    integration_types: [0, 1],
    contexts: [0, 1, 2],
  },
  {
    name: "notas",
    type: 1,
    description: "Notas de Sophia y qué necesita para pasar con 3,0 📊",
    options: [{ type: 3, name: "materia", description: "Una materia (vacío = todas)", required: false, max_length: 80 }],
    integration_types: [0, 1],
    contexts: [0, 1, 2],
  },
];

/* ---------------- firma de Discord (Ed25519) ---------------- */
const hexBytes = (h: string) => new Uint8Array((h.match(/../g) || []).map((b) => parseInt(b, 16)));

export async function verifyDiscord(body: string, signature: string | null, timestamp: string | null, publicKey: string): Promise<boolean> {
  if (!signature || !timestamp || !publicKey || !/^[0-9a-f]{64}$/i.test(publicKey.trim()) || !/^[0-9a-f]+$/i.test(signature)) return false;
  try {
    const key = await crypto.subtle.importKey("raw", hexBytes(publicKey.trim()), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify("Ed25519", key, hexBytes(signature), new TextEncoder().encode(timestamp + body));
  } catch {
    return false;
  }
}

/* ---------------- qué preguntaron ---------------- */
type Img = { url: string; mime: string; size: number };
export interface Pregunta {
  texto: string;
  imagenes: Img[];
  pensar: boolean;
  quien: string;
  autorCitado?: string;
}

const imgsOf = (atts: any[]): Img[] =>
  (atts || [])
    .filter((a) => /^image\/(png|jpe?g|webp|gif)/i.test(a?.content_type || "") && Number(a?.size || 0) <= MAX_IMG && typeof a?.url === "string")
    .slice(0, 3)
    .map((a) => ({ url: a.url, mime: String(a.content_type).split(";")[0], size: Number(a.size || 0) }));

export function readQuestion(it: any): Pregunta | null {
  const d = it?.data || {};
  const user = it?.member?.user || it?.user || {};
  const quien = user.global_name || user.username || "alguien";
  if (d.type === 3 || d.target_id) {
    const m = d.resolved?.messages?.[d.target_id];
    if (!m) return null;
    const imgs = imgsOf(m.attachments || []);
    const embeds = (m.embeds || []).map((e: any) => [e.title, e.description].filter(Boolean).join("\n")).filter(Boolean).join("\n");
    const texto = [m.content, embeds].filter(Boolean).join("\n").trim();
    if (!texto && !imgs.length) return null;
    return { texto, imagenes: imgs, pensar: false, quien, autorCitado: m.author?.global_name || m.author?.username };
  }
  const opt = (n: string) => (d.options || []).find((o: any) => o.name === n)?.value;
  const attId = opt("imagen");
  const att = attId ? d.resolved?.attachments?.[attId] : null;
  return { texto: String(opt("pregunta") || "").trim(), imagenes: att ? imgsOf([att]) : [], pensar: !!opt("pensar"), quien };
}

/* ---------------- la respuesta de la IA ---------------- */
const DISCORD_RULES = `

[RESPONDES EN DISCORD]
- Usa Markdown de Discord: **negrita**, listas con "-", títulos cortos con "###". Nada de tablas, HTML, diagramas mermaid ni líneas IMAGEN/DIAGRAMA.
- Sé clara y directa: lo esencial primero. Normalmente 120–300 palabras; más solo si piden detalle o el tema lo exige (máx. ~550 palabras).
- Si te muestran una imagen, descríbela con criterio médico y aclara que no reemplaza la evaluación de un profesional cuando sea un caso real.
- Si arriba vienen DATOS DEL PORTAL (horario, notas o material de sus apps), respóndele con esos datos: son los reales de Sophia. Las cuentas de notas ya vienen hechas: no las recalcules ni inventes notas. Si el material de sus apps responde la pregunta, básate en él y nombra la app. Los enlaces se agregan solos al final: no escribas URLs.`;

/* ---------------- datos del portal (horario, notas, apps) ---------------- */
const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const WANTS_HORARIO = /\b(clases?|horarios?|toca|entro|salgo|agenda|recordatorios?|pendientes?|hoy|manana|ahora|semana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/;
const WANTS_NOTAS = /\b(notas?|promedios?|calificacion(es)?|aprob\w*|pasar|paso|reprob\w*|como voy|necesito sacar|ramos?|quiz(es)?|parciales)\b/;
const WANTS_APP = /\b(muestra(me)?|abre|abrir|ensena(me)?|link|enlace|donde (esta|veo|encuentro))\b/;

export interface PortalContext {
  text: string;
  links: { label: string; url: string }[];
}

export async function portalContext(question: string): Promise<PortalContext> {
  const q = sinTildes(question);
  const blocks: string[] = [];
  const links: { label: string; url: string }[] = [];
  const horario = WANTS_HORARIO.test(q);
  const notas = WANTS_NOTAS.test(q);
  const jobs: Promise<void>[] = [];
  if (horario)
    jobs.push(
      loadSpace()
        .then((d) => void blocks.push(`[HORARIO Y RECORDATORIOS DE SOPHIA]\n${scheduleSummary(d, localNow()).text}`))
        .catch(() => void blocks.push("[HORARIO] No pude leer el horario de la nube ahora mismo.")),
    );
  if (notas)
    jobs.push(
      loadGrades()
        .then(({ perfil, materias }) => {
          if (!materias.length) return void blocks.push("[NOTAS] No encontré materias en la calculadora.");
          const m = findSubject(q, materias);
          const list = m ? [m, ...materias.filter((x) => x !== m)] : materias;
          blocks.push(
            `[NOTAS DE ${String(perfil?.nombre || "Sophia").toUpperCase()} — calculadora, escala 1,0 a 5,0, se aprueba con 3,0 o más. Cálculos ya hechos y exactos: úsalos tal cual]\n` +
              list.map(subjectLine).join("\n\n"),
          );
        })
        .catch(() => void blocks.push("[NOTAS] No pude leer la calculadora de notas ahora mismo.")),
    );
  if (!(horario || notas) || q.length > 90)
    jobs.push(
      searchStudy(question, 5)
        .then((hits: StudyHit[]) => {
          if (!hits.length) return;
          let used = 0;
          const body = hits
            .map((h) => {
              const t = `[${h.app} · ${h.section} — ${h.title}]\n${h.text.slice(0, 1500)}`;
              used += t.length;
              return used < 6000 ? t : "";
            })
            .filter(Boolean)
            .join("\n\n");
          blocks.push(`[MATERIAL DE LAS APPS Y APUNTES DE SOPHIA que calza con la pregunta]\n${body}`);
          const seen = new Set<string>();
          for (const h of hits) {
            if (!/^https?:/.test(h.url) || seen.has(h.url) || links.length >= 3) continue;
            seen.add(h.url);
            links.push({ label: `${h.app} › ${h.title.replace(/\s*→\s*/g, " › ").replace(/\(\d+\/\d+\)/, "").trim()}`, url: h.url });
          }
        })
        .catch(() => {}),
    );
  if (WANTS_APP.test(q))
    jobs.push(
      findAppByName(question)
        .then((a) => {
          if (a) links.unshift({ label: a.nombre, url: a.url });
        })
        .catch(() => {}),
    );
  await Promise.all(jobs);
  return { text: blocks.join("\n\n"), links: links.slice(0, 4) };
}

export function linksBlock(links: { label: string; url: string }[]): string {
  if (!links.length) return "";
  return "\n\n📚 **Para verlo en tus apps:**\n" + links.map((l) => `- [${l.label.replace(/[\[\]]/g, "").slice(0, 90)}](<${l.url}>)`).join("\n");
}

export function discordRequest(p: Pregunta, images: AiPart[], ctx = ""): AiRequest {
  const intro = p.autorCitado
    ? `${p.quien} te pide que leas este mensaje de ${p.autorCitado} y respondas o expliques lo que haga falta:\n"""\n${p.texto || "(solo imagen)"}\n"""`
    : p.texto || "Explícame esta imagen.";
  const prefer = pickBrain({ text: p.texto, thinking: p.pensar, attachment: images.length > 0 }).prefer;
  return {
    system: CINNABOT_SYSTEM_PROMPT + DISCORD_RULES,
    systemCompact: CINNABOT_COMPACT_PROMPT + DISCORD_RULES,
    messages: [{ role: "user", parts: [{ text: (ctx ? `${ctx}\n\n[FIN DE LOS DATOS DEL PORTAL]\n\n` : "") + intro.slice(0, 6000) }, ...images] }],
    prefer,
    tier: "smart",
    thinking: p.pensar,
    reasoning: p.pensar ? "high" : "low",
    maxTokens: p.pensar ? 3500 : 1600,
    temperature: 0.5,
  };
}

const PROVIDER_NAME: Record<string, string> = { anthropic: "Claude Haiku", groq: "Groq", gemini: "Gemini", openrouter: "OpenRouter" };

/** Limpia lo que Discord no muestra bien y corta en trozos de ≤ 2000 caracteres (sin romper bloques de código). */
export function toDiscordChunks(text: string, limit = 1950): string[] {
  let t = (text || "")
    .replace(/<think>[\s\S]*?<\/think>/g, "")
    .replace(/```mermaid[\s\S]*?```/g, "")
    .replace(/^\s*(IMAGEN|DIAGRAMA)\s*:.*$/gim, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!t) t = "No me salió una respuesta esta vez 🥺 ¿Lo intentas de nuevo?";
  const out: string[] = [];
  while (t.length > limit) {
    let cut = t.lastIndexOf("\n\n", limit);
    if (cut < limit * 0.5) cut = t.lastIndexOf("\n", limit);
    if (cut < limit * 0.5) cut = t.lastIndexOf(" ", limit);
    if (cut < limit * 0.5) cut = limit;
    let part = t.slice(0, cut);
    let rest = t.slice(cut).replace(/^\s+/, "");
    if ((part.match(/```/g) || []).length % 2 === 1) {
      part += "\n```";
      rest = "```\n" + rest;
    }
    out.push(part);
    t = rest;
  }
  out.push(t);
  return out.slice(0, 5);
}

async function imageParts(imgs: Img[]): Promise<AiPart[]> {
  const parts: AiPart[] = [];
  for (const im of imgs) {
    try {
      const r = await fetch(im.url);
      if (!r.ok) continue;
      const buf = new Uint8Array(await r.arrayBuffer());
      if (buf.length > MAX_IMG) continue;
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      parts.push({ inline: { mime: im.mime, data: btoa(bin) } });
    } catch {}
  }
  return parts;
}

async function webhook(appId: string, token: string, method: "PATCH" | "POST", content: string) {
  const url = `${API()}/webhooks/${appId}/${token}${method === "PATCH" ? "/messages/@original" : ""}`;
  const r = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
  });
  if (!r.ok) console.warn("Discord webhook", method, r.status, (await r.text()).slice(0, 200));
}

/** Trabajo que sigue después de responder "pensando…": pregunta a la IA y edita el mensaje. */
export async function answerInteraction(it: any, p: Pregunta) {
  const appId = it.application_id;
  const token = it.token;
  try {
    const [imgs, ctx] = await Promise.all([imageParts(p.imagenes), p.texto ? portalContext(p.texto).catch(() => ({ text: "", links: [] })) : Promise.resolve({ text: "", links: [] } as PortalContext)]);
    const r = await generate(discordRequest(p, imgs, ctx.text));
    const pie = `\n-# 🌸 Cinnabot · ${PROVIDER_NAME[r.provider] || r.provider}${p.pensar ? " · pensó a fondo" : ""}`;
    const head = p.autorCitado ? `> ${(p.texto || "🖼️ imagen").slice(0, 140).replace(/\n+/g, " ")}${p.texto.length > 140 ? "…" : ""}\n\n` : !p.autorCitado && p.texto ? `> **${p.quien}:** ${p.texto.slice(0, 160).replace(/\n+/g, " ")}${p.texto.length > 160 ? "…" : ""}\n\n` : "";
    const chunks = toDiscordChunks(r.text + linksBlock(ctx.links), 1950 - pie.length - Math.min(head.length, 320));
    chunks[0] = head + chunks[0];
    chunks[chunks.length - 1] += pie;
    await webhook(appId, token, "PATCH", chunks[0]);
    for (const c of chunks.slice(1)) await webhook(appId, token, "POST", c);
  } catch (e: any) {
    console.warn("Discord IA:", e?.message);
    await webhook(appId, token, "PATCH", "Uy, ahora mismo no pude pensar la respuesta 😿 (las IAs están ocupadas o sin cuota). Prueba de nuevo en un ratito.").catch(() => {});
  }
}

/**
 * Atiende un aviso de Discord ya verificado. Devuelve la respuesta inmediata y, si hay que
 * pensar, entrega el trabajo pendiente a `later` (context.waitUntil en Netlify).
 */
/** /horario y /notas: respuestas directas con los datos (sin IA, gratis y al tiro). */
export async function quickAnswer(it: any): Promise<string> {
  const d = it?.data || {};
  const opt = (n: string) => (d.options || []).find((o: any) => o.name === n)?.value;
  if (d.name === "horario") {
    const cuando = String(opt("cuando") || "ahora");
    const now = localNow();
    const s = scheduleSummary(await loadSpace(true), now);
    const t: Record<string, string> = {
      ahora: `### 🕐 ${now.label}\n${s.ahora}\n\n**Hoy:**\n${s.hoy}`,
      hoy: `### 📅 Hoy, ${now.label}\n${s.hoy}`,
      manana: `### 📅 Mañana\n${s.manana}`,
      semana: `### 🗓️ Semana de Sophia\n${s.semana || "Sin clases cargadas."}`,
      recordatorios: `### 📌 Recordatorios pendientes (2 semanas)\n${s.recordatorios || "Nada pendiente 🎉"}`,
    };
    return (t[cuando] || t.ahora) + `\n-# 🌸 Cinnabot · horario del portal`;
  }
  if (d.name === "notas") {
    const { perfil, materias } = await loadGrades(true);
    if (!materias.length) return "No encontré materias en la calculadora de notas 🥺";
    const want = String(opt("materia") || "").trim();
    const m = want ? findSubject(want, materias) : null;
    if (want && !m) return `No encontré «${want}». Materias: ${materias.map((x) => x.materia).join(", ")}.`;
    const list = m ? [m] : materias;
    return `### 📊 Notas de ${perfil?.nombre || "Sophia"}${m ? ` · ${m.materia}` : ""}\n` + list.map(subjectLine).join("\n\n") + `\n-# 🌸 Cinnabot · calculadora de notas (aprueba con 3,0)`;
  }
  return "🌸";
}

async function runQuick(it: any) {
  try {
    const chunks = toDiscordChunks(await quickAnswer(it));
    await webhook(it.application_id, it.token, "PATCH", chunks[0]);
    for (const c of chunks.slice(1)) await webhook(it.application_id, it.token, "POST", c);
  } catch (e: any) {
    console.warn("Discord datos:", e?.message);
    await webhook(it.application_id, it.token, "PATCH", "No pude leer los datos del portal ahora mismo 😿 Prueba de nuevo en un ratito.").catch(() => {});
  }
}

export function handleInteraction(it: any, later: (p: Promise<unknown>) => void): unknown {
  if (it?.type === 1) return { type: 1 }; // PING
  if (it?.type !== 2) return { type: 4, data: { content: "🌸", flags: 64 } };
  if (it?.data?.name === "horario" || it?.data?.name === "notas") {
    later(runQuick(it));
    return { type: 5 };
  }
  const p = readQuestion(it);
  if (!p || (!p.texto && !p.imagenes.length)) {
    return { type: 4, data: { content: "No encontré texto ni imágenes que leer en ese mensaje 🥺", flags: 64 } };
  }
  later(answerInteraction(it, p));
  return { type: 5 }; // "Cinnabot está pensando…"
}

/* ---------------- registrar los comandos (una vez) ---------------- */
export async function registerCommands(): Promise<{ ok: boolean; detail: string }> {
  const token = getEnv("DISCORD_BOT_TOKEN").trim();
  if (!token) return { ok: false, detail: "Falta DISCORD_BOT_TOKEN en Netlify (solo hace falta para registrar los comandos)." };
  let appId = getEnv("DISCORD_APP_ID").trim();
  if (!appId) {
    try {
      appId = atob(token.split(".")[0].replace(/-/g, "+").replace(/_/g, "/"));
    } catch {}
  }
  if (!/^\d{15,22}$/.test(appId)) return { ok: false, detail: "No pude leer el ID de la aplicación: agrega DISCORD_APP_ID en Netlify." };
  const r = await fetch(`${API()}/applications/${appId}/commands`, {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bot ${token}` },
    body: JSON.stringify(DISCORD_COMMANDS),
  });
  if (r.ok) return { ok: true, detail: `Comandos listos: /cinnabot, /horario, /notas y "Preguntar a Cinnabot" (app ${appId}).` };
  const msg = (await r.text()).slice(0, 200);
  return { ok: false, detail: r.status === 401 ? "El DISCORD_BOT_TOKEN no es válido (¿lo copiaste completo o lo reseteaste?)." : `Discord respondió ${r.status}: ${msg}` };
}

/** Estado para /api/discord (sin mostrar claves). */
export function discordStatus() {
  return {
    publicKey: /^[0-9a-f]{64}$/i.test(getEnv("DISCORD_PUBLIC_KEY").trim()),
    botToken: !!getEnv("DISCORD_BOT_TOKEN").trim(),
    appId: !!getEnv("DISCORD_APP_ID").trim(),
  };
}
