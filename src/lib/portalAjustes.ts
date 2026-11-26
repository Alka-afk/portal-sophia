/**
 * Ajustes del portal que se eligen en el panel de admin y valen en todos los dispositivos:
 * - qué botones del menú se esconden (Horario Escolar, Calculadora, Mi semestre…);
 * - si el encabezado de arriba se esconde solo.
 * Viven en la nube (`spaces/sophia-portal-ajustes-v1`) y se recuerdan en el navegador para que
 * el menú aparezca al tiro, sin esperar a la nube.
 */
import React from "react";
import { readDoc, writeDoc } from "../shared/cuadernos";

export const AJUSTES_DOC = "sophia-portal-ajustes-v1";
export interface PortalAjustes {
  ocultas: string[]; // ids de pestañas
  encabezadoAuto: boolean;
}
const DEFECTO: PortalAjustes = { ocultas: [], encabezadoAuto: true };
const LS = "sophia_portal_ajustes";

const limpio = (d: any): PortalAjustes => ({
  ocultas: Array.isArray(d?.ocultas) ? d.ocultas.filter((x: unknown) => typeof x === "string").slice(0, 30) : [],
  encabezadoAuto: d?.encabezadoAuto !== false,
});
let actual: PortalAjustes = (() => {
  try {
    return limpio(JSON.parse(localStorage.getItem(LS) || "null") || DEFECTO);
  } catch {
    return DEFECTO;
  }
})();
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());
const fijar = (a: PortalAjustes) => {
  actual = a;
  try {
    localStorage.setItem(LS, JSON.stringify(a));
  } catch {}
  avisar();
};

let cargado = false;
export async function cargarAjustes(): Promise<PortalAjustes> {
  try {
    const d = (await readDoc(AJUSTES_DOC))?.data;
    if (d) fijar(limpio(d));
  } catch {}
  cargado = true;
  return actual;
}
export async function guardarAjustes(ch: Partial<PortalAjustes>): Promise<void> {
  const nuevo = limpio({ ...actual, ...ch });
  fijar(nuevo);
  await writeDoc(AJUSTES_DOC, nuevo);
}
export const ajustesActuales = () => actual;

/** Hook: los ajustes (se actualizan al leer la nube o al cambiarlos en el panel). */
export function usePortalAjustes(): PortalAjustes {
  const [, set] = React.useState(0);
  React.useEffect(() => {
    const f = () => set((n) => n + 1);
    oyentes.add(f);
    if (!cargado) cargarAjustes();
    const vis = () => document.visibilityState === "visible" && cargarAjustes();
    document.addEventListener("visibilitychange", vis);
    return () => {
      oyentes.delete(f);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);
  return actual;
}
