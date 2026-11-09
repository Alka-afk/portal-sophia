/** Mandar mensajes (y archivos) a Discord como respuesta a un comando. */
import { getEnv } from "./ai/ai";

export const discordApi = () => (getEnv("DISCORD_API_BASE") || "https://discord.com/api/v10").replace(/\/+$/, "");
/** Discord deja subir hasta 10 MB por mensaje sin Nitro. */
export const DISCORD_MAX_UPLOAD = 9_800_000;

export interface OutFile {
  name: string;
  bytes: Uint8Array;
  mime?: string;
}

/** Limpia lo que Discord no muestra bien y corta en trozos de ≤ 2000 caracteres (sin romper bloques de código). */
export function toDiscordChunks(text: string, limit = 1950, max = 5): string[] {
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
  return out.slice(0, max);
}

/** Edita el mensaje «pensando…» (PATCH) o agrega uno nuevo (POST), con archivos opcionales. */
export async function webhook(appId: string, token: string, method: "PATCH" | "POST", content: string, files: OutFile[] = []) {
  const url = `${discordApi()}/webhooks/${appId}/${token}${method === "PATCH" ? "/messages/@original" : ""}`;
  const payload: any = { content, allowed_mentions: { parse: [] } };
  let init: RequestInit;
  if (files.length) {
    payload.attachments = files.map((f, i) => ({ id: i, filename: f.name }));
    const fd = new FormData();
    fd.append("payload_json", JSON.stringify(payload));
    files.forEach((f, i) => fd.append(`files[${i}]`, new Blob([f.bytes as BlobPart], { type: f.mime || "application/octet-stream" }), f.name));
    init = { method, body: fd };
  } else {
    init = { method, headers: { "content-type": "application/json" }, body: JSON.stringify(payload) };
  }
  const r = await fetch(url, init);
  if (!r.ok) {
    const t = (await r.text()).slice(0, 200);
    console.warn("Discord webhook", method, r.status, t);
    if (files.length && (r.status === 413 || /entity too large|file.*large/i.test(t))) throw Object.assign(new Error("archivo muy grande para Discord"), { tooLarge: true });
  }
}

/** Responde con un texto largo (en varios mensajes) y archivos en el primero. */
export async function reply(it: any, text: string, files: OutFile[] = [], max = 5) {
  const chunks = toDiscordChunks(text, 1950, max);
  await webhook(it.application_id, it.token, "PATCH", chunks[0], files);
  for (const c of chunks.slice(1)) await webhook(it.application_id, it.token, "POST", c);
}

/** Descarga un adjunto de Discord. */
export async function fetchAttachment(url: string, max: number): Promise<Uint8Array | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const len = Number(r.headers.get("content-length") || 0);
    if (len && len > max) return null;
    const b = new Uint8Array(await r.arrayBuffer());
    return b.length > max ? null : b;
  } catch {
    return null;
  }
}

export function toBase64(buf: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
