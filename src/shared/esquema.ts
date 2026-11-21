/** Esquemas de estudio: la IA da el contenido (JSON) y aquí se arma la página (para el chat de Discord y el modo voz). */
export const ESQUEMA_PROMPT = `Arma un ESQUEMA visual para estudiar medicina. Responde SOLO JSON válido, sin texto extra:
{"titulo": "corto", "flujo": ["paso 1", "paso 2", "..."], "bloques": [{"titulo": "…", "puntos": ["…", "…"]}], "nota": "una línea clave (opcional)"}
- "flujo": solo si hay una secuencia o mecanismo (2 a 7 pasos de pocas palabras); si no, [].
- "bloques": 2 a 6 cajas con 2 a 5 puntos cortos cada una (máx. 12 palabras por punto).
- Español, contenido correcto y útil para estudiar.`;

const escH = (t: string) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function htmlEsquema(e: { titulo?: string; flujo?: string[]; bloques?: { titulo?: string; puntos?: string[] }[]; nota?: string }, o: { fluido?: boolean } = {}): string {
  const colores = ["#7c3aed", "#0ea5e9", "#ec4899", "#10b981", "#f59e0b", "#6366f1"];
  const flujo = (e.flujo || []).filter(Boolean).slice(0, 8);
  const bloques = (e.bloques || []).filter((b) => b && (b.titulo || b.puntos?.length)).slice(0, 6);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;padding:${o.fluido ? 16 : 28}px;width:${o.fluido ? "auto" : "1100px"};background:linear-gradient(135deg,#fdf4ff,#eff6ff);font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b}
h1{margin:0 0 18px;font-size:30px;color:#4c1d95;text-align:center}
.flujo{display:flex;align-items:stretch;justify-content:center;flex-wrap:wrap;gap:8px;margin:0 0 22px}
.paso{background:#fff;border:2px solid #a78bfa;border-radius:14px;padding:10px 14px;font-weight:600;font-size:17px;max-width:200px;text-align:center;box-shadow:0 2px 6px #0001;display:flex;align-items:center}
.flecha{display:flex;align-items:center;font-size:26px;color:#7c3aed;font-weight:700}
.grid{display:grid;grid-template-columns:repeat(${bloques.length <= 2 ? bloques.length || 1 : bloques.length === 4 ? 2 : 3},1fr);gap:16px}
.caja{background:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 3px 10px #0001;border-top:6px solid var(--c)}
.caja h2{margin:0 0 8px;font-size:20px;color:var(--c)}ul{margin:0;padding-left:20px}li{margin:4px 0;font-size:16.5px;line-height:1.35}
.nota{margin-top:20px;background:#fef3c7;border-left:6px solid #f59e0b;border-radius:10px;padding:10px 14px;font-size:17px;font-weight:600}
.pie{margin-top:14px;text-align:right;font-size:13px;color:#94a3b8}${o.fluido ? "@media(max-width:700px){.grid{grid-template-columns:1fr}h1{font-size:22px}}" : ""}
</style></head><body><div id="esquema">
<h1>${escH(e.titulo || "Esquema")}</h1>
${flujo.length ? `<div class="flujo">${flujo.map((p, i) => `${i ? '<div class="flecha">→</div>' : ""}<div class="paso">${escH(p)}</div>`).join("")}</div>` : ""}
${bloques.length ? `<div class="grid">${bloques.map((b, i) => `<div class="caja" style="--c:${colores[i % colores.length]}"><h2>${escH(b.titulo || "")}</h2><ul>${(b.puntos || []).slice(0, 7).map((p) => `<li>${escH(p)}</li>`).join("")}</ul></div>`).join("")}</div>` : ""}
${e.nota ? `<div class="nota">💡 ${escH(e.nota)}</div>` : ""}
<div class="pie">🌸 Cinnabot</div></div></body></html>`;
}


export interface Esquema {
  titulo?: string;
  flujo?: string[];
  bloques?: { titulo?: string; puntos?: string[] }[];
  nota?: string;
}

/** Saca el JSON del esquema de lo que respondió la IA (null si no sirve). */
export function leerEsquema(texto: string): Esquema | null {
  try {
    const e = JSON.parse(/\{[\s\S]*\}/.exec(texto || "")?.[0] || "null");
    return e && (e.bloques?.length || e.flujo?.length) ? e : null;
  } catch {
    return null;
  }
}
