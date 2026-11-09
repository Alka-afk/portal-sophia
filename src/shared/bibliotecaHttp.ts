/** Rutas /api/biblioteca… (Request/Response web: sirven igual en la Edge Function y en el servidor de la PC). */
import { LibraryError, deleteDoc, listDocs, streamDocument, updateDoc, uploadPart, MAX_FILE, MAX_TOTAL, PART_BYTES } from "./biblioteca";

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
    let m = /^\/api\/biblioteca\/archivo\/([a-z0-9]{8,32})(?:\/.*)?$/.exec(path);
    if (m && (req.method === "GET" || req.method === "HEAD")) {
      const r = await streamDocument(m[1]);
      if (!r) return json({ error: "No encontré ese archivo." }, 404);
      const download = new URL(req.url).searchParams.get("descargar") === "1";
      const ascii = r.meta.nombre.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
      return new Response(req.method === "HEAD" ? null : r.stream, {
        headers: {
          "content-type": r.meta.tipo,
          "content-length": String(r.meta.size),
          "content-disposition": `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(r.meta.nombre)}`,
          "cache-control": "private, max-age=3600",
          "x-content-type-options": "nosniff",
          // un .html guardado se muestra como texto, nunca se ejecuta dentro del portal
          ...(r.meta.tipo.startsWith("text/html") ? { "content-security-policy": "sandbox" } : {}),
        },
      });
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
    m = /^\/api\/biblioteca\/([a-z0-9]{8,32})$/.exec(path);
    if (m && req.method === "PATCH") {
      const b: any = await req.json().catch(() => ({}));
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
