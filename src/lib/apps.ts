/**
 * Apps de estudio: viven en Cloudflare Pages (carpeta /apps del repositorio) y el portal las muestra en /apps/<slug>.
 * Agregar una app solo publica en Cloudflare: no gasta las publicaciones de Netlify.
 */
export interface StudyApp {
  slug: string;
  nombre: string;
  icono: string;
  color: string;
  descripcion: string;
  materia?: string;
  fuente?: string; // id de la fuente de Cinnabot
  fuentesExtra?: string[];
  origen?: string; // página original (por ejemplo, en Claude)
}

const env = ((import.meta as any).env || {}) as Record<string, string | undefined>;

/** Dónde están publicadas las apps. En tu PC (npm run dev) se sirven desde la carpeta apps/ en /a. */
export const APPS_ORIGIN: string = (() => {
  const fromEnv = (env.VITE_APPS_ORIGIN || "").trim().replace(/\/+$/, "");
  if (fromEnv) return fromEnv;
  if (typeof location !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port) return `${location.origin}/a`;
  return "https://portal-sophia-apps.pages.dev";
})();

export const appUrl = (slug: string) => `${APPS_ORIGIN}/${encodeURIComponent(slug)}/`;

let catalog: Promise<StudyApp[]> | null = null;
export function loadCatalog(force = false): Promise<StudyApp[]> {
  if (!catalog || force)
    catalog = fetch(`${APPS_ORIGIN}/apps.json`, { cache: force ? "no-store" : "default" })
      .then((r) => {
        if (!r.ok) throw new Error(`Las apps respondieron ${r.status}`);
        return r.json();
      })
      .then((j) => ((j.apps || []) as (StudyApp & { oculto?: boolean })[]).filter((x) => !x.oculto))
      .catch((e) => {
        catalog = null;
        throw e;
      });
  return catalog;
}

/** Índice de fuentes de Cinnabot: primero el de las apps (se actualiza sin publicar el portal), si no, el incluido en el portal. */
export async function fetchFuentesIndex(): Promise<{ base: string; index: any }> {
  try {
    const r = await fetch(`${APPS_ORIGIN}/fuentes/index.json`);
    if (r.ok) return { base: APPS_ORIGIN, index: await r.json() };
  } catch {
    /* sin conexión con las apps: se usa la copia del portal */
  }
  const r = await fetch("/fuentes/index.json");
  return { base: "", index: await r.json() };
}
