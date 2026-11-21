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

export interface EsquemaData {
  titulo?: string;
  flujo?: string[];
  bloques?: { titulo?: string; puntos?: string[] }[];
  nota?: string;
}

const s = (v: unknown, max = 140) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Deja un esquema que venga de la IA limpio y con límites (o null si no trae nada). */
export function limpiarEsquema(raw: any): EsquemaData | null {
  if (!raw || typeof raw !== "object") return null;
  const flujo = (Array.isArray(raw.flujo) ? raw.flujo : []).map((x: any) => s(x, 70)).filter(Boolean).slice(0, 8);
  const bloques = (Array.isArray(raw.bloques) ? raw.bloques : [])
    .map((b: any) => ({ titulo: s(b?.titulo, 60), puntos: (Array.isArray(b?.puntos) ? b.puntos : []).map((p: any) => s(p, 120)).filter(Boolean).slice(0, 6) }))
    .filter((b: any) => b.titulo || b.puntos.length)
    .slice(0, 6);
  if (!flujo.length && !bloques.length) return null;
  return { titulo: s(raw.titulo, 80), flujo, bloques, nota: s(raw.nota, 160) || undefined };
}

/**
 * Convierte un diagrama Mermaid (lo que a veces manda la IA, incluso todo en una línea) en un esquema:
 * los nodos en el orden en que aparecen quedan como pasos del flujo. Así nunca se ve el código crudo.
 */
export function esquemaDeMermaid(mermaid: string, titulo = ""): EsquemaData | null {
  const vistos = new Map<string, string>();
  const re = /([A-Za-z][\w-]*)\s*(?:\[\[|\[\(|\(\(|\[|\(|\{\{|\{|>)\s*"?([^"\]\)\}\n]+?)"?\s*(?:\]\]|\)\]|\)\)|\]|\)|\}\}|\})/g;
  for (const m of String(mermaid || "").matchAll(re)) {
    const id = m[1];
    const label = m[2].replace(/<br\s*\/?>/gi, " ").replace(/\s+/g, " ").trim();
    if (/^(flowchart|graph|subgraph|classDef|style)$/i.test(id) || !label) continue;
    if (!vistos.has(id)) vistos.set(id, label);
  }
  const nodos = [...vistos.values()].slice(0, 12);
  if (!nodos.length) return null;
  if (nodos.length <= 8) return { titulo, flujo: nodos, bloques: [] };
  return { titulo, flujo: nodos.slice(0, 6), bloques: [{ titulo: "Además", puntos: nodos.slice(6) }] };
}

/** Las piezas del esquema en el orden en que se van mostrando (pasos del flujo, cajas y la nota final). */
export function piezasEsquema(e: EsquemaData): string[] {
  return [
    ...(e.flujo || []),
    ...(e.bloques || []).map((b) => [b.titulo, ...(b.puntos || [])].filter(Boolean).join(" · ")),
    ...(e.nota ? [e.nota] : []),
  ];
}

const normal = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ ]+/g, " ");
const VACIAS = new Set("para pero como cuando donde desde hasta entre sobre tiene tienen esta este estos estas esas esos eso ese esa porque sino tambien mucho muchos muy mas menos cada otro otra otros otras todo toda todos todas puede pueden hace hacen".split(" "));
const raices = (t: string) => [...new Set(normal(t).split(" ").filter((w) => w.length >= 4 && !VACIAS.has(w)).map((w) => w.slice(0, 6)))];

/**
 * ¿Cuántas piezas del esquema mostrar, según lo que Cinnabot ya dijo? Aparece cada pieza que ya nombró
 * (y todas las anteriores) y, aunque no las nombre, avanzan al ritmo de la explicación.
 * Devuelve { ver: cuántas se ven, foco: la pieza de la que está hablando ahora (o -1) }.
 */
export function sincronizarEsquema(
  piezas: string[],
  dicho: string,
  parte: number,
  total: number,
  ultimoTrozo = "",
  o: { ya?: number; nota?: boolean } = {},
): { ver: number; foco: number } {
  const dichas = new Set(raices(dicho));
  const ahora = new Set(raices(ultimoTrozo || dicho));
  const ya = o.ya ?? 0;
  // la nota final (la idea clave) resume todo: repite palabras del comienzo, así que sale al final y no por coincidencia
  const buscables = o.nota ? piezas.length - 1 : piezas.length;
  let ver = 0;
  let foco = -1;
  for (let i = 0; i < buscables; i++) {
    const r = raices(piezas[i]);
    if (!r.length) continue;
    const basta = Math.min(3, Math.ceil(r.length / 2)); // ~la mitad de sus palabras (máx. 3 para las cajas largas)
    // de a poco: una pieza nombrada puede adelantarse como mucho 2 lugares a lo que ya se ve
    if (i <= Math.max(ya, ver) + 1 && r.filter((w) => dichas.has(w)).length >= basta) ver = Math.max(ver, i + 1);
    if (r.filter((w) => ahora.has(w)).length >= basta) foco = i;
  }
  const ritmo = total > 0 ? Math.floor((piezas.length * parte) / total) : piezas.length; // va un poco detrás de la voz
  ver = Math.max(1, ya, ver, ritmo);
  if (foco >= ver) foco = -1;
  return { ver: Math.min(piezas.length, ver), foco };
}
