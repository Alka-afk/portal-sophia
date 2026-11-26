/**
 * Modo liviano: para navegadores SIN aceleración gráfica (todo se dibuja con el procesador).
 *
 * Medido con la aceleración apagada (26-11-2026): el portal gastaba un núcleo entero (~100 %) aun quieto.
 * Dos cosas lo causaban, y solo juntas: (1) el desenfoque en vivo de ~30 paneles de vidrio, que se recalcula
 * cada vez que algo cambia detrás o dentro de ellos, y (2) que bastaba UNA animación suave para que la
 * página se redibujara 60 veces por segundo. Con el modo liviano:
 *  - los paneles quedan con su mismo color pero sin desenfoque en vivo (el fondo detrás es un degradado
 *    suave: comparado píxel a píxel, la diferencia es de 1–2 tonos de 255);
 *  - las animaciones decorativas que se repiten siempre (nubes, flotar, latidos, Cinnabot…) avanzan
 *    15 veces por segundo con el mismo tiempo y recorrido, en vez de 60;
 *  - el reflejo que sigue al mouse se actualiza 20 veces por segundo.
 * Resultado: de ~100 % a ~20–50 % de un núcleo, según la sección.
 *
 * Con aceleración gráfica no cambia nada. Se puede forzar en el panel de admin (🧭 Menú → Modo liviano),
 * por dispositivo: «auto» (detecta), «si» o «no».
 */
const PREF = "sophia_modo_liviano";
export type ModoLiviano = "auto" | "si" | "no";

export const prefLiviano = (): ModoLiviano => {
  try {
    const v = localStorage.getItem(PREF);
    return v === "si" || v === "no" ? v : "auto";
  } catch {
    return "auto";
  }
};

/** ¿El navegador dibuja sin tarjeta gráfica? (WebGL apagado o por software: SwiftShader, llvmpipe…) */
export function sinAceleracion(): boolean {
  try {
    const guardado = sessionStorage.getItem("sophia_sin_gpu");
    if (guardado) return guardado === "1";
  } catch {}
  let r = true;
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl") || c.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (gl) {
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const nombre = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || "");
      r = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i.test(nombre);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {}
  try {
    sessionStorage.setItem("sophia_sin_gpu", r ? "1" : "0");
  } catch {}
  return r;
}

export const livianoActivo = () => {
  const p = prefLiviano();
  return p === "si" || (p === "auto" && sinAceleracion());
};

/* ---------------- reloj de 15 cuadros por segundo para las animaciones infinitas ---------------- */
let reloj: number | undefined;
const alTicar = new Set<(ahora: number) => void>();
/** Algo que se tiene que dibujar al mismo ritmo que las animaciones (los GIF). Devuelve cómo dejar de escuchar. */
export function alTic(fn: (ahora: number) => void): () => void {
  alTicar.add(fn);
  return () => alTicar.delete(fn);
}
const inicio = new WeakMap<Animation, number>();
const tomadas = new Set<Animation>();
function tic() {
  if (document.hidden) return;
  const quieto = document.documentElement.classList.contains("reposo");
  const ahora = performance.now();
  for (const a of document.getAnimations()) {
    const t = a.effect?.getTiming();
    if (!t || t.iterations !== Infinity) continue;
    if ((a as any).animationName === "spin") continue; // los «cargando» giran suaves
    if (!inicio.has(a)) {
      inicio.set(a, ahora - (Number(a.currentTime) || 0));
      tomadas.add(a);
      a.pause();
    }
    if (!quieto) a.currentTime = ahora - inicio.get(a)!;
  }
  for (const a of tomadas) if (a.playState === "idle") tomadas.delete(a);
  if (!quieto) for (const f of alTicar) f(ahora);
}
function iniciarReloj() {
  if (reloj !== undefined) return;
  reloj = window.setInterval(tic, 1000 / 15);
}
function pararReloj() {
  clearInterval(reloj);
  reloj = undefined;
  for (const a of tomadas) {
    try {
      a.play();
    } catch {}
  }
  tomadas.clear();
}

/** Aplica (o quita) el modo liviano según la preferencia de este dispositivo. */
export function aplicarLiviano(): boolean {
  const si = livianoActivo();
  document.documentElement.classList.toggle("liviano", si);
  if (si) iniciarReloj();
  else pararReloj();
  return si;
}
export function cambiarLiviano(p: ModoLiviano): boolean {
  try {
    localStorage.setItem(PREF, p);
  } catch {}
  return aplicarLiviano();
}
