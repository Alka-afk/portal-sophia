/**
 * Fotos de las apps y PDF con Cloudflare Browser Rendering (un Chrome en la nube de Cloudflare).
 * Plan gratis: 10 minutos de navegador al día (≈ 60–100 fotos o PDF).
 *
 * Variables en Netlify:
 *   CF_ACCOUNT_ID      ID de la cuenta de Cloudflare (la misma de hubsophh.pages.dev)
 *   CF_BROWSER_TOKEN   token de API con permiso «Browser Rendering / Browser Run – Edit»
 */
import { getEnv } from "./ai/ai";

export const cfConfigured = () => !!(getEnv("CF_ACCOUNT_ID").trim() && getEnv("CF_BROWSER_TOKEN").trim());
const base = () => (getEnv("CF_API_BASE") || "https://api.cloudflare.com/client/v4").replace(/\/+$/, "");

export class BrowserError extends Error {}

async function call(action: "screenshot" | "pdf", body: Record<string, unknown>): Promise<Uint8Array> {
  if (!cfConfigured()) throw new BrowserError("Falta configurar Cloudflare (CF_ACCOUNT_ID y CF_BROWSER_TOKEN).");
  const acc = getEnv("CF_ACCOUNT_ID").trim();
  let last = "";
  // Cloudflare renombró el servicio («browser-rendering» → «browser-run»): se prueba con los dos
  for (const svc of ["browser-rendering", "browser-run"]) {
    const r = await fetch(`${base()}/accounts/${acc}/${svc}/${action}`, {
      method: "POST",
      headers: { authorization: `Bearer ${getEnv("CF_BROWSER_TOKEN").trim()}`, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const ct = r.headers.get("content-type") || "";
    if (r.ok && !ct.includes("json")) return new Uint8Array(await r.arrayBuffer());
    const t = (await r.text()).slice(0, 300);
    last = `${r.status}: ${t}`;
    if (r.status === 429) throw new BrowserError("Se acabaron los minutos gratis de navegador de hoy en Cloudflare (vuelven mañana).");
    if (r.status === 401 || r.status === 403) throw new BrowserError("Cloudflare rechazó el token (revisa CF_BROWSER_TOKEN y su permiso de Browser Rendering).");
    if (r.status !== 404) break;
  }
  throw new BrowserError(`Cloudflare respondió ${last}`);
}

/**
 * Foto de una app de estudio mostrando una parte: se abre la app, se le pide a su guía
 * (_cinnabot.js) que vaya a esa sección y se espera a que la resalte.
 */
export async function screenshotSection(url: string, partes: string[], resumen = false): Promise<Uint8Array> {
  const msg = JSON.stringify({ type: "cinnabot:ir", partes, resumen, id: "foto" });
  const script = `setTimeout(function(){window.postMessage(${msg},"*")},700);`;
  const style = ".cinnabot-aqui{animation:none!important;outline:3px solid #ec4899!important;outline-offset:3px;background:rgba(253,224,71,.35)!important}";
  const body = {
    url,
    viewport: { width: 1280, height: 900, deviceScaleFactor: 1 },
    gotoOptions: { waitUntil: "networkidle0", timeout: 30000 },
    addScriptTag: [{ content: script }],
    addStyleTag: [{ content: style }],
    screenshotOptions: { type: "jpeg", quality: 82 },
  };
  if (!partes.length) return call("screenshot", body);
  try {
    return await call("screenshot", { ...body, waitForSelector: { selector: ".cinnabot-aqui", timeout: 9000 } });
  } catch (e) {
    if (e instanceof BrowserError && /minutos|token|configurar/.test(e.message)) throw e;
    return call("screenshot", body); // no encontró la sección a tiempo: al menos la app
  }
}

/** Foto de una página del portal cuando aparece `selector` (por ejemplo, una hoja de un cuaderno). */
export async function screenshotPage(url: string, selector: string, width: number, height: number): Promise<Uint8Array> {
  return call("screenshot", {
    url,
    viewport: { width, height, deviceScaleFactor: 1 },
    gotoOptions: { waitUntil: "networkidle0", timeout: 30000 },
    waitForSelector: { selector, timeout: 15000 },
    screenshotOptions: { type: "jpeg", quality: 85, clip: { x: 0, y: 0, width, height } },
  });
}

/** Foto (PNG nítido) de una página HTML armada por nosotros, recortada al elemento. */
export async function screenshotHtml(html: string, _selector: string, width = 1100): Promise<Uint8Array> {
  return call("screenshot", {
    html,
    viewport: { width: width + 56, height: 200, deviceScaleFactor: 2 }, // alto chico: fullPage queda del alto del esquema
    gotoOptions: { waitUntil: "load", timeout: 20000 },
    screenshotOptions: { type: "png", fullPage: true },
  });
}

/** Convierte HTML (por ejemplo, un resumen) en PDF tamaño carta. */
export async function htmlToPdf(html: string, o: { a4?: boolean } = {}): Promise<Uint8Array> {
  return call("pdf", { html, pdfOptions: { format: o.a4 ? "a4" : "letter", printBackground: true, preferCSSPageSize: !!o.a4, margin: { top: "18mm", bottom: "18mm", left: "16mm", right: "16mm" } } });
}

/* ---------------- Markdown sencillo → HTML (para el PDF de un resumen) ---------------- */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s: string) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<i>$2</i>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\[([^\]]+)\]\(<?(https?:[^)>\s]+)>?\)/g, '<a href="$2">$1</a>');

export function markdownToHtml(md: string, title: string): string {
  const out: string[] = [];
  let list: "ul" | "ol" | null = null;
  const close = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  for (const raw of md.replace(/\r/g, "").split("\n")) {
    const line = raw.trimEnd();
    let m: RegExpExecArray | null;
    if (!line.trim()) {
      close();
      continue;
    }
    if (/^-#\s/.test(line)) {
      close();
      out.push(`<p class="sub">${inline(line.replace(/^-#\s*/, ""))}</p>`);
    } else if ((m = /^(#{1,4})\s+(.*)$/.exec(line))) {
      close();
      out.push(`<h${m[1].length + 1}>${inline(m[2])}</h${m[1].length + 1}>`);
    } else if ((m = /^\s*[-*•]\s+(.*)$/.exec(line))) {
      if (list !== "ul") (close(), out.push("<ul>"), (list = "ul"));
      out.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(line))) {
      if (list !== "ol") (close(), out.push("<ol>"), (list = "ol"));
      out.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = /^>\s?(.*)$/.exec(line))) {
      close();
      out.push(`<blockquote>${inline(m[1])}</blockquote>`);
    } else {
      close();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  close();
  const fecha = new Date().toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
body{font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2a44;font-size:12.5pt;line-height:1.55}
header{border-bottom:3px solid #f9a8d4;padding-bottom:8px;margin-bottom:16px}
header h1{font-size:20pt;margin:0;color:#0c4a6e}header p{margin:2px 0 0;color:#64748b;font-size:10pt}
h2{color:#0369a1;font-size:15pt;margin:18px 0 6px}h3{color:#be185d;font-size:13pt;margin:14px 0 4px}h4,h5{font-size:12pt;margin:10px 0 4px}
li{margin:3px 0}blockquote{border-left:4px solid #f9a8d4;background:#fdf2f8;margin:8px 0;padding:6px 12px;border-radius:6px}
code{background:#f1f5f9;padding:1px 4px;border-radius:4px}.sub{color:#94a3b8;font-size:9.5pt}a{color:#0369a1}
</style></head><body><header><h1>${esc(title)}</h1><p>🌸 Cinnabot · Portal Médico Sophia · ${fecha}</p></header>${out.join("\n")}</body></html>`;
}
