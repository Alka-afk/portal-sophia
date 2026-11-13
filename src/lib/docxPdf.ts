/**
 * Word (.docx) → PDF, para abrirlo en el visor y adjuntarlo a los apuntes.
 * El navegador pasa el Word a HTML (mammoth, con sus imágenes) y el portal lo imprime en PDF
 * (Cloudflare). El PDF queda guardado junto al Word: la 2.ª vez abre al tiro.
 */
export interface DocLite {
  id: string;
  nombre: string;
  tipo: string;
  pdf?: string;
  desde?: string;
  materia?: string;
  size?: number;
}

export const esWord = (d: Pick<DocLite, "nombre" | "tipo">) => /wordprocessingml/.test(d.tipo) || /\.docx$/i.test(d.nombre);

const enCurso = new Map<string, Promise<DocLite>>();

/** HTML del Word (con las imágenes adentro). */
export async function wordAHtml(bytes: ArrayBuffer): Promise<string> {
  const mod: any = await import("mammoth/mammoth.browser.js");
  const mammoth = mod.default || mod;
  const r = await mammoth.convertToHtml({ arrayBuffer: bytes });
  return String(r.value || "");
}

/** Devuelve la versión en PDF del Word (la crea si no existe). */
export function pdfDeWord(d: DocLite): Promise<DocLite> {
  if (!enCurso.has(d.id))
    enCurso.set(
      d.id,
      (async () => {
        if (d.pdf) {
          const list = await fetch("/api/biblioteca").then((r) => r.json()).catch(() => ({ docs: [] }));
          const ya = (list.docs || []).find((x: DocLite) => x.id === d.pdf);
          if (ya) return ya;
        }
        const bytes = await (await fetch(`/api/biblioteca/archivo/${d.id}/${encodeURIComponent(d.nombre)}`)).arrayBuffer();
        const html = await wordAHtml(bytes);
        if (!html.trim()) throw new Error("El Word está vacío o no se pudo leer.");
        const r = await fetch(`/api/biblioteca/convertir/${d.id}`, { method: "POST", headers: { "content-type": "text/html; charset=utf-8" }, body: html });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || `No pude pasarlo a PDF (${r.status})`);
        return j.doc as DocLite;
      })().finally(() => setTimeout(() => enCurso.delete(d.id), 1000)),
    );
  return enCurso.get(d.id)!;
}
