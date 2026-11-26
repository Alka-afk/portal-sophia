/**
 * Avisa al registro de errores (/api/errores) cuando algo falla en la página: errores sin atrapar,
 * promesas rechazadas y secciones que se caen (ErrorBoundary). Lo ve Ale en el panel → 🐞 Errores y en #log-cinnabot.
 * No manda datos de Sophia: solo el mensaje, la pila, la sección y el tipo de dispositivo.
 */
const API_BASE = ((import.meta as any).env?.VITE_API_BASE || "").trim().replace(/\/+$/, "");
const vistos = new Map<string, number>();
let enviados = 0;

function dispositivo() {
  const ua = navigator.userAgent;
  const so = /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "otro";
  const nav = /Edg\//.test(ua) ? "Edge" : /Brave/.test(ua) || (navigator as any).brave ? "Brave" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "navegador";
  const app = /wv\)|; wv/.test(ua) || (window as any).Capacitor ? " · APK" : "";
  return `${so} · ${nav}${app} · ${window.innerWidth}×${window.innerHeight}`;
}
function version() {
  const s = document.querySelector('script[type="module"][src*="/assets/index-"]') as HTMLScriptElement | null;
  return s?.src.match(/index-([\w-]+)\.js/)?.[1] || "dev";
}
function seccion() {
  try {
    const tab = localStorage.getItem("sophia_last_tab") || "";
    return `${location.pathname}${tab ? ` · ${tab.replace(/"/g, "")}` : ""}`;
  } catch {
    return location.pathname;
  }
}

export function reportarError(e: unknown, extra: { donde?: string; detalle?: string; nivel?: "error" | "aviso" } = {}) {
  try {
    const err = e as any;
    const mensaje = String(err?.message || err?.reason?.message || err || "Error desconocido").slice(0, 500);
    const detalle = (extra.detalle || err?.stack || "").toString().slice(0, 3000);
    // el mismo error no se manda más de una vez por minuto, y como mucho 15 por visita
    const k = mensaje + (extra.donde || "");
    if (Date.now() - (vistos.get(k) || 0) < 60_000 || enviados >= 15) return;
    vistos.set(k, Date.now());
    enviados++;
    const body = JSON.stringify({ origen: "portal", nivel: extra.nivel || "error", mensaje, detalle, donde: extra.donde || seccion(), dispositivo: dispositivo(), version: version() });
    fetch(`${API_BASE}/api/errores`, { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {}
}

/** Se llama una vez al cargar la página. En desarrollo (npm run dev) también reporta, al servidor local. */
export function iniciarReporteDeErrores() {
  window.addEventListener("error", (ev) => {
    // errores de scripts de otros sitios o extensiones llegan sin detalle: no sirven
    if (!ev.error && /^Script error/i.test(ev.message || "")) return;
    reportarError(ev.error || ev.message, { detalle: ev.error?.stack || `${ev.filename}:${ev.lineno}:${ev.colno}` });
  });
  window.addEventListener("unhandledrejection", (ev) => reportarError(ev.reason));
}
