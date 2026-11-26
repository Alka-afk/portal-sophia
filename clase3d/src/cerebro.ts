/**
 * El "cerebro" de Cinnabot:
 *  - Portal (por defecto): /api/voice/clase — Claude/Gemini/Groq, usa sus apuntes, horario, notas y biblioteca,
 *    y manda gesto, esquema e imagen mientras escribe.
 *  - Local: Ollama en este PC (Qwen3 4B cabe en la RTX 3050 de 4 GB). Sin internet y sin límites; algo menos experto.
 *    Usa las mismas instrucciones del modo voz y arma el esquema con una segunda pasada.
 *  - Auto: portal y, si falla (sin internet, límite de uso), local.
 */
import { EXTRA, MODO_PROMPT, VOICE_PROMPT, limpiarVoz, GESTOS } from "../../src/shared/vozPrompts";
import { ESQUEMA_PROMPT } from "../../src/shared/esquema";
import { ajustes, type Modo } from "./ajustes";

export interface Eventos {
  texto?: (d: string) => void;
  gesto?: (g: string) => void;
  preparando?: (tema: string) => void;
  esquema?: (e: any) => void;
  imagen?: (i: { query: string; caption: string }) => void;
  cerebro?: (quien: "portal" | "local") => void;
}
export type Msg = { role: "user" | "assistant"; content: string };

export async function preguntar(messages: Msg[], topic: string, modo: Modo, on: Eventos, signal?: AbortSignal): Promise<{ text: string }> {
  if (ajustes.cerebro === "local") return local(messages, topic, modo, on, signal);
  try {
    on.cerebro?.("portal");
    return await portal(messages, topic, modo, on, signal);
  } catch (e: any) {
    if (e?.name === "AbortError" || ajustes.cerebro === "portal" || e?.yaHablo) throw e;
    if (!(await hayLocal())) throw e;
    on.cerebro?.("local");
    return local(messages, topic, modo, on, signal);
  }
}

async function portal(messages: Msg[], topic: string, modo: Modo, on: Eventos, signal?: AbortSignal) {
  const res = await fetch("/api/voice/clase", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages, topic, modo, origen: "3d" }), signal });
  if (!res.ok || !/ndjson/.test(res.headers.get("content-type") || "")) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error || `El portal respondió ${res.status}`);
  }
  const dec = new TextDecoder();
  const reader = res.body!.getReader();
  let buf = "";
  let fin: any = null;
  let hablo = false;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        const o = JSON.parse(line);
        if (o.error) throw new Error(o.error);
        if (o.d) (hablo = true), on.texto?.(o.d);
        if (o.gesto) on.gesto?.(o.gesto);
        if (o.preparando) on.preparando?.(o.preparando);
        if (o.esquema) on.esquema?.(o.esquema);
        if (o.imagen) on.imagen?.(o.imagen);
        if (o.done) fin = o;
      }
    }
  } catch (e: any) {
    if (hablo) e.yaHablo = true; // ya empezó a hablar: no se cambia de cerebro a la mitad
    throw e;
  }
  if (!fin) throw Object.assign(new Error("Se cortó la respuesta"), { yaHablo: hablo });
  return { text: fin.text || "" };
}

/* ------------------------------ IA local (Ollama) ------------------------------ */
export async function hayLocal(): Promise<boolean> {
  try {
    const r = await fetch("/local/ollama/api/tags", { signal: AbortSignal.timeout(1500) });
    if (!r.ok) return false;
    const j = await r.json();
    return (j.models || []).some((m: any) => String(m.name).startsWith(ajustes.modeloLocal.split(":")[0]));
  } catch {
    return false;
  }
}

async function local(messages: Msg[], topic: string, modo: Modo, on: Eventos, signal?: AbortSignal) {
  const sistema = `${VOICE_PROMPT.replace(/- Sé breve:[^\n]*\n/, modo === "rapido" ? "- Sé breve: 2 a 4 oraciones.\n" : "")}${MODO_PROMPT[modo] || ""}${EXTRA}\nTema actual: ${topic}`;
  const res = await fetch("/local/ollama/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: ajustes.modeloLocal, stream: true, think: false, messages: [{ role: "system", content: sistema }, ...messages.slice(-10)], options: { temperature: 0.6, num_ctx: 4096 } }),
    signal,
  });
  if (!res.ok) throw new Error("La IA local (Ollama) no respondió. ¿Está abierta?");
  const dec = new TextDecoder();
  const reader = res.body!.getReader();
  let buf = "";
  let todo = "";
  let linea = ""; // primeras líneas: GESTO / ESQUEMA (no se leen)
  let cabecera = true;
  let pedido = "";
  let esquemaP: Promise<void> | null = null;
  const emitirTexto = (d: string) => {
    if (!cabecera) return on.texto?.(d);
    linea += d;
    // mientras las líneas empiecen con una marca, se procesan aquí
    for (;;) {
      const nl = linea.indexOf("\n");
      if (nl < 0) {
        if (linea.length > 24 && !/^\s*\**(GESTO|ESQUEMA|IMAGEN)/i.test(linea)) {
          cabecera = false;
          on.texto?.(linea);
          linea = "";
        }
        return;
      }
      const l = linea.slice(0, nl);
      linea = linea.slice(nl + 1);
      const g = /^\s*\**GESTO\**\s*:\s*(\S+)/i.exec(l);
      const e = /^\s*\**ESQUEMA\**\s*:\s*(.+)/i.exec(l);
      if (g) {
        const x = GESTOS.find((k) => g[1].toLowerCase().startsWith(k));
        if (x) on.gesto?.(x);
      } else if (e) {
        pedido = e[1].trim();
        on.preparando?.(pedido);
        esquemaP = armarEsquemaLocal(pedido, topic, signal).then((es) => es && on.esquema?.(es)).catch(() => {});
      } else if (l.trim()) {
        cabecera = false;
        on.texto?.(l + "\n" + linea);
        linea = "";
        return;
      }
    }
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const l = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!l) continue;
      const o = JSON.parse(l);
      const d = o.message?.content || "";
      if (d) {
        todo += d;
        emitirTexto(d);
      }
    }
  }
  if (linea) on.texto?.(linea);
  const r = limpiarVoz(todo);
  if (r.imagen) on.imagen?.(r.imagen);
  if (esquemaP) await esquemaP;
  return { text: r.texto };
}

async function armarEsquemaLocal(tema: string, topic: string, signal?: AbortSignal) {
  const res = await fetch("/local/ollama/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: ajustes.modeloLocal, stream: false, think: false, format: "json", messages: [{ role: "system", content: ESQUEMA_PROMPT }, { role: "user", content: `Tema: ${tema} (${topic})` }], options: { temperature: 0.3 } }),
    signal,
  });
  if (!res.ok) return null;
  try {
    return JSON.parse((await res.json()).message?.content || "null");
  } catch {
    return null;
  }
}

/** Guarda lo conversado como apunte en un cuaderno del portal. */
export async function guardarClase(turns: Msg[], topic: string, cuaderno: string) {
  const r = await fetch("/api/voice/guardar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ turns, topic, cuaderno }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "No se pudo guardar");
  return j as { apunte: { titulo: string }; cuaderno: string };
}
