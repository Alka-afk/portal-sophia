/**
 * Ahorro de recursos: marca la página «en reposo» (clase `reposo` en <html>) cuando nadie la usa,
 * para que las animaciones decorativas se congelen (ver la sección 9 de index.css).
 * Reposo = 45 s sin mover el mouse, tocar, escribir ni desplazar; o la ventana sin foco; o la pestaña escondida.
 */
const ESPERA = 45_000;

export function iniciarReposo(): () => void {
  if (typeof window === "undefined") return () => {};
  const html = document.documentElement;
  let t: number | undefined;
  let ultimo = 0;
  const poner = (si: boolean) => html.classList.toggle("reposo", si);
  const activo = () => {
    const ahora = Date.now();
    if (ahora - ultimo < 400 && !html.classList.contains("reposo")) return; // no rearmar el reloj en cada píxel
    ultimo = ahora;
    poner(false);
    clearTimeout(t);
    t = window.setTimeout(() => poner(true), ESPERA);
  };
  const visible = () => (document.hidden ? poner(true) : activo());
  const sinFoco = () => poner(true);
  const ev: [string, EventListener][] = [
    ["pointermove", activo],
    ["pointerdown", activo],
    ["keydown", activo],
    ["wheel", activo],
    ["touchstart", activo],
    ["scroll", activo],
    ["focus", activo],
    ["blur", sinFoco],
  ];
  for (const [n, f] of ev) window.addEventListener(n, f, { passive: true, capture: n === "scroll" });
  document.addEventListener("visibilitychange", visible);
  activo();
  return () => {
    clearTimeout(t);
    for (const [n, f] of ev) window.removeEventListener(n, f, { capture: n === "scroll" } as any);
    document.removeEventListener("visibilitychange", visible);
    poner(false);
  };
}
