/** Rutas /api/biblioteca… (Request/Response web: sirven igual en la Edge Function y en el servidor de la PC). */
import { cfConfigured, htmlToPdf } from "./cfBrowser";
import { leerFicha, procesarDocumento } from "./bibliotecaFicha";
import { errorDelServidor } from "./errores";
import { AiUnavailableError } from "./ai/ai";
import { LibraryError, deleteDoc, esWord, getDocMeta, guardarVersionPdf, listDocs, plantillaWord, parseRange, readImage, saveImage, setPair, streamDocument, updateDoc, uploadPart, MAX_FILE, MAX_TOTAL, PART_BYTES } from "./biblioteca";

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const dec = (v: string | null) => {
  try {
    return decodeURIComponent(v || "");
  } catch {
    return v || "";
  }
};

export async function bibliotecaRoute(req: Request, path: string): Promise<Response | null> {
  if (!path.startsWith("/api/biblioteca")) return null;
  try {
    if (req.method === "GET" && path === "/api/biblioteca") {
      const docs = await listDocs();
      return json({ docs, usado: docs.reduce((a, d) => a + d.size, 0), max: MAX_TOTAL, maxArchivo: MAX_FILE, parte: PART_BYTES });
    }
    if (req.method === "POST" && path === "/api/biblioteca/imagen") {
      const id = await saveImage(new Uint8Array(await req.arrayBuffer()));
      return json({ id, url: `/api/biblioteca/imagen/${id}` });
    }
    const im = /^\/api\/biblioteca\/imagen\/([a-z0-9]{8,32})$/.exec(path);
    if (im && req.method === "GET") {
      const r = await readImage(im[1]);
      if (!r) return json({ error: "No encontré esa imagen." }, 404);
      return new Response(r.bytes as BodyInit, { headers: { "content-type": r.mime, "content-length": String(r.bytes.length), "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
    }
    let m = /^\/api\/biblioteca\/archivo\/([a-z0-9]{8,32})(?:\/.*)?$/.exec(path);
    if (m && (req.method === "GET" || req.method === "HEAD")) {
      const meta = await getDocMeta(m[1]);
      if (!meta) return json({ error: "No encontré ese archivo." }, 404);
      const range = parseRange(req.headers.get("range"), meta.size);
      if (range === "invalid") return new Response(null, { status: 416, headers: { "content-range": `bytes */${meta.size}` } });
      const download = new URL(req.url).searchParams.get("descargar") === "1";
      const ascii = meta.nombre.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
      const headers: Record<string, string> = {
        "content-type": meta.tipo,
        "accept-ranges": "bytes",
        "content-disposition": `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(meta.nombre)}`,
        // un archivo nunca cambia (cada subida tiene su propio id): el navegador lo guarda y la 2.ª vez abre al tiro
        "cache-control": "private, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
        // un .html guardado se muestra como texto, nunca se ejecuta dentro del portal
        ...(meta.tipo.startsWith("text/html") ? { "content-security-policy": "sandbox" } : {}),
      };
      if (req.method === "HEAD") return new Response(null, { headers: { ...headers, "content-length": String(meta.size) } });
      const r = await streamDocument(m[1], range || undefined);
      if (!r) return json({ error: "No encontré ese archivo." }, 404);
      if (range)
        return new Response(r.stream, { status: 206, headers: { ...headers, "content-length": String(range.end - range.start + 1), "content-range": `bytes ${range.start}-${range.end}/${meta.size}` } });
      return new Response(r.stream, { headers: { ...headers, "content-length": String(meta.size) } });
    }
    if (req.method === "POST" && path === "/api/biblioteca/subir") {
      const h = req.headers;
      const bytes = new Uint8Array(await req.arrayBuffer());
      const meta = await uploadPart({
        id: h.get("x-id") || "",
        parte: Number(h.get("x-parte")),
        total: Number(h.get("x-total")),
        size: Number(h.get("x-size")),
        nombre: dec(h.get("x-nombre")),
        tipo: h.get("x-tipo") || "",
        materia: dec(h.get("x-materia")),
        bytes,
      });
      return json({ ok: true, listo: !!meta, doc: meta });
    }
    // Word → PDF: el navegador (o el PC) manda el Word ya pasado a HTML; Cloudflare lo imprime en PDF
    // Ficha de Cinnabot: leer y procesar (procesar tarda: responde en vivo con latidos)
    m = /^\/api\/biblioteca\/ficha\/([a-z0-9]{8,32})$/.exec(path);
    if (m && req.method === "GET") {
      const f = await leerFicha(m[1]);
      return f ? json({ ficha: f }) : json({ error: "Este documento todavía no tiene ficha." }, 404);
    }
    m = /^\/api\/biblioteca\/procesar\/([a-z0-9]{8,32})$/.exec(path);
    if (m && req.method === "POST") {
      const id = m[1];
      if (!(await getDocMeta(id))) return json({ error: "No encontré ese archivo." }, 404);
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8000);
          try {
            send({ done: true, ...(await procesarDocumento(id)) });
          } catch (e: any) {
            await errorDelServidor("/api/biblioteca/procesar", e, undefined, e instanceof AiUnavailableError ? "aviso" : "error");
            send({ error: e?.message || "Cinnabot no pudo leer el documento", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    m = /^\/api\/biblioteca\/convertir\/([a-z0-9]{8,32})$/.exec(path);
    if (m && req.method === "POST") {
      const w = await getDocMeta(m[1]);
      if (!w) return json({ error: "No encontré ese archivo." }, 404);
      if (!esWord(w)) return json({ error: "Solo se convierten archivos Word (.docx)." }, 400);
      const ya = w.pdf ? await getDocMeta(w.pdf) : null;
      if (ya && !new URL(req.url).searchParams.has("rehacer")) return json({ doc: ya });
      if (!cfConfigured()) return json({ error: "Para pasar Word a PDF falta configurar Cloudflare (CF_ACCOUNT_ID y CF_BROWSER_TOKEN)." }, 503);
      const html = await req.text();
      if (html.length < 10) return json({ error: "Llegó vacío." }, 400);
      if (html.length > 9_000_000) return json({ error: "El Word es muy grande para pasarlo a PDF (muchas imágenes)." }, 413);
      const pdf = await htmlToPdf(plantillaWord(html, w.nombre), { a4: true });
      return json({ doc: await guardarVersionPdf(w.id, pdf) });
    }
    m = /^\/api\/biblioteca\/([a-z0-9]{8,32})$/.exec(path);
    if (m && req.method === "PATCH") {
      const b: any = await req.json().catch(() => ({}));
      if ("par" in b) {
        const docs = await setPair(m[1], b.par ? String(b.par) : null, b.rol === "original" ? "original" : "traduccion");
        return json({ docs });
      }
      return json({ doc: await updateDoc(m[1], { nombre: b.nombre, materia: b.materia, resumen: b.resumen }) });
    }
    if (m && req.method === "DELETE") return (await deleteDoc(m[1])) ? json({ ok: true }) : json({ error: "No encontré ese archivo." }, 404);
    return json({ error: "Ruta no encontrada" }, 404);
  } catch (e: any) {
    if (e instanceof LibraryError) return json({ error: e.message }, e.status);
    console.warn("biblioteca:", e?.message);
    return json({ error: "La biblioteca no respondió: " + String(e?.message || e).slice(0, 160) }, 500);
  }
}
