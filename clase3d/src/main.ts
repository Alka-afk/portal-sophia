/** Cinnabot Clases 3D: según la ventana, la clase (salón), el compañero flotante o el lector de documentos. */
import "./style.css";

// Si algo falla, avisa al registro de errores del portal (panel de admin → 🐞 Errores y #log-cinnabot)
const vistos = new Set<string>();
function reportar(e: any) {
  const mensaje = String(e?.message || e?.reason?.message || e || "Error").slice(0, 500);
  if (vistos.has(mensaje) || vistos.size > 15 || /abort/i.test(mensaje)) return;
  vistos.add(mensaje);
  const escritorio = !!(window as any).cinnabot || /Electron/.test(navigator.userAgent);
  fetch("/api/errores", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ origen: "cinnabot3d", mensaje, detalle: String(e?.stack || e?.reason?.stack || "").slice(0, 3000), donde: new URLSearchParams(location.search).get("modo") || "clase", dispositivo: escritorio ? "programa de escritorio" : "web" }),
    keepalive: true,
  }).catch(() => {});
}
addEventListener("error", (ev) => ev.error && reportar(ev.error));
addEventListener("unhandledrejection", (ev) => reportar(ev.reason));

const modo = new URLSearchParams(location.search).get("modo");
if (modo === "companero") import("./companero").then((m) => m.iniciarCompanero());
else if (modo === "lector") import("./lector").then((m) => m.iniciarLector());
else import("./clase").then((m) => m.iniciarClase());
