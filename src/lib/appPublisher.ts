/**
 * Publicar apps de estudio desde el portal, sin depender de nadie:
 * el panel sube los archivos al repositorio de GitHub en UN solo commit y Cloudflare Pages
 * (conectado a ese repositorio) publica la carpeta apps/ sola en ~1 minuto.
 *
 * La llave (token) de GitHub se guarda solo en este navegador (localStorage), nunca en la página.
 */
import type { StudyApp } from "./apps";
import type { Fragmento } from "./appExtract";

const LS_TOKEN = "sophia_gh_token_v1";
const LS_REPO = "sophia_gh_repo_v1";
export const DEFAULT_REPO = "Alka-afk/portal-sophia";
const BRANCH = "main";
const API = "https://api.github.com";

/** Dónde vive la versión publicada de las apps (para saber cuándo Cloudflare ya la publicó). */
export const PROD_APPS_ORIGIN = (((import.meta as any).env || {}).VITE_APPS_ORIGIN || "https://portal-sophia-apps.pages.dev").replace(/\/+$/, "");

export function getToken(): string {
  try {
    return localStorage.getItem(LS_TOKEN) || "";
  } catch {
    return "";
  }
}
export function getRepo(): string {
  try {
    return localStorage.getItem(LS_REPO) || DEFAULT_REPO;
  } catch {
    return DEFAULT_REPO;
  }
}
export function saveConnection(token: string, repo: string) {
  localStorage.setItem(LS_TOKEN, token.trim());
  localStorage.setItem(LS_REPO, repo.trim() || DEFAULT_REPO);
}
export function forgetConnection() {
  localStorage.removeItem(LS_TOKEN);
}

export class GitHubError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}

async function gh(path: string, init: RequestInit & { raw?: boolean; token?: string; repo?: string } = {}) {
  const token = init.token ?? getToken();
  const repo = init.repo ?? getRepo();
  if (!token) throw new GitHubError("Primero conecta GitHub con tu llave (token).", 401);
  let r: Response;
  try {
    r = await fetch(`${API}/repos/${repo}${path}`, {
      ...init,
      headers: {
        Accept: init.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
      cache: "no-store",
    });
  } catch {
    throw new GitHubError("No se pudo conectar con GitHub. Revisa tu internet.");
  }
  if (!r.ok) {
    let detail = "";
    try {
      detail = (await r.json()).message || "";
    } catch {}
    const msg =
      r.status === 401
        ? "La llave de GitHub no es válida o ya venció. Crea una nueva y pégala otra vez."
        : r.status === 403
          ? "La llave no tiene permiso para escribir. Al crearla, en «Contents» elige «Read and write»."
          : r.status === 404
            ? `No encontré el repositorio «${repo}» o la llave no tiene acceso a él.`
            : r.status === 409 || r.status === 422
              ? `GitHub rechazó el cambio (${detail || r.status}).`
              : `GitHub respondió ${r.status}${detail ? `: ${detail}` : ""}.`;
    throw new GitHubError(msg, r.status);
  }
  if (r.status === 204) return null;
  return init.raw ? r.text() : r.json();
}

/** Comprueba la llave y que pueda escribir en el repositorio. */
export async function verifyConnection(token: string, repo: string): Promise<{ fullName: string; private: boolean }> {
  const j = await gh("", { token, repo });
  if (j?.permissions && !j.permissions.push)
    throw new GitHubError("La llave puede ver el repositorio pero no escribir. En «Contents» elige «Read and write».", 403);
  return { fullName: j.full_name, private: !!j.private };
}

/** Lee un archivo de texto del repositorio (null si no existe). */
export async function readText(path: string): Promise<string | null> {
  try {
    return (await gh(`/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${BRANCH}`, { raw: true })) as string;
  } catch (e) {
    if (e instanceof GitHubError && e.status === 404) return null;
    throw e;
  }
}
export async function readJson<T = any>(path: string): Promise<T | null> {
  const t = await readText(path);
  return t == null ? null : (JSON.parse(t) as T);
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export type FileChange = { path: string; content: string | Uint8Array } | { path: string; delete: true };

/** Sube varios cambios en un solo commit (si alguien cambió algo justo antes, reintenta una vez). */
export async function commitFiles(changes: FileChange[], message: string, onStep?: (s: string) => void): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    const ref = await gh(`/git/ref/heads/${BRANCH}`);
    const head = ref.object.sha as string;
    const base = await gh(`/git/commits/${head}`);
    const tree: any[] = [];
    let n = 0;
    for (const c of changes) {
      if ("delete" in c) {
        tree.push({ path: c.path, mode: "100644", type: "blob", sha: null });
        continue;
      }
      onStep?.(`Subiendo archivos (${++n}/${changes.filter((x) => !("delete" in x)).length})…`);
      const blob =
        typeof c.content === "string"
          ? await gh("/git/blobs", { method: "POST", body: JSON.stringify({ content: c.content, encoding: "utf-8" }) })
          : await gh("/git/blobs", { method: "POST", body: JSON.stringify({ content: toBase64(c.content), encoding: "base64" }) });
      tree.push({ path: c.path, mode: "100644", type: "blob", sha: blob.sha });
    }
    onStep?.("Guardando el cambio en GitHub…");
    const newTree = await gh("/git/trees", { method: "POST", body: JSON.stringify({ base_tree: base.tree.sha, tree }) });
    const commit = await gh("/git/commits", { method: "POST", body: JSON.stringify({ message, tree: newTree.sha, parents: [head] }) });
    try {
      await gh(`/git/refs/heads/${BRANCH}`, { method: "PATCH", body: JSON.stringify({ sha: commit.sha, force: false }) });
      return commit.sha as string;
    } catch (e) {
      if (attempt === 0 && e instanceof GitHubError && e.status === 422) continue;
      throw e;
    }
  }
}

/** Todos los archivos dentro de una carpeta del repositorio. */
export async function listFolder(prefix: string): Promise<string[]> {
  const ref = await gh(`/git/ref/heads/${BRANCH}`);
  const t = await gh(`/git/trees/${ref.object.sha}?recursive=1`);
  const p = prefix.replace(/\/?$/, "/");
  return (t.tree || []).filter((x: any) => x.type === "blob" && x.path.startsWith(p)).map((x: any) => x.path as string);
}

/* ------------------------------ catálogo ------------------------------ */

export interface CatalogApp extends StudyApp {
  oculto?: boolean;
  alias?: string[];
  actualizado?: string;
}
export interface Catalog {
  apps: CatalogApp[];
  [k: string]: any;
}
export interface FuenteIndexEntry {
  id: string;
  nombre: string;
  icono: string;
  url?: string;
  descripcion: string;
  tags?: string[];
  archivo: string;
  total: number;
  app?: string;
  alias?: string[];
  oculto?: boolean;
}
export interface FuentesIndex {
  version: number;
  actualizado: string;
  fuentes: FuenteIndexEntry[];
}

export async function loadRemoteState(): Promise<{ catalog: Catalog; index: FuentesIndex }> {
  const [catalog, index] = await Promise.all([readJson<Catalog>("apps/apps.json"), readJson<FuentesIndex>("apps/fuentes/index.json")]);
  return {
    catalog: catalog || { apps: [] },
    index: index || { version: 1, actualizado: today(), fuentes: [] },
  };
}

const today = () => new Date().toISOString().slice(0, 10);
const json = (x: unknown) => JSON.stringify(x, null, 1) + "\n";

export interface PublishInput {
  app: CatalogApp; // slug, nombre, icono, color, descripcion, materia, alias
  html?: string; // nueva página (si no viene, se mantiene la actual)
  extras?: { name: string; bytes: Uint8Array }[];
  fragmentos?: Fragmento[]; // texto para Cinnabot (si no viene, se mantiene)
  isNew: boolean;
}

export async function publishApp(input: PublishInput, onStep?: (s: string) => void): Promise<string> {
  onStep?.("Leyendo el catálogo actual…");
  const { catalog, index } = await loadRemoteState();
  const { app } = input;
  const exists = catalog.apps.some((a) => a.slug === app.slug);
  if (input.isNew && exists) throw new GitHubError(`Ya existe una app con la dirección «${app.slug}». Elige otra.`);
  const fuenteId = app.fuente || app.slug;
  const entry: CatalogApp = { ...app, fuente: fuenteId, actualizado: today() };
  if (!entry.alias?.length) delete entry.alias;
  if (!entry.oculto) delete entry.oculto;
  catalog.apps = exists ? catalog.apps.map((a) => (a.slug === app.slug ? { ...a, ...entry } : a)) : [...catalog.apps, entry];

  const changes: FileChange[] = [];
  if (input.html != null) changes.push({ path: `apps/${app.slug}/index.html`, content: input.html });
  for (const f of input.extras || []) changes.push({ path: `apps/${app.slug}/${f.name.replace(/^[\\/]+|\.\.+/g, "")}`, content: f.bytes });

  const archivo = (index.fuentes.find((f) => f.id === fuenteId)?.archivo || `fuentes/${fuenteId}.json`).replace(/^\/+/, "");
  let total = index.fuentes.find((f) => f.id === fuenteId)?.total || 0;
  const header = {
    id: fuenteId,
    nombre: app.nombre,
    icono: app.icono,
    url: `${PROD_APPS_ORIGIN}/${app.slug}/`,
    descripcion: app.descripcion,
    tags: [app.materia, app.slug].filter(Boolean).map((t) => String(t).toLowerCase()),
  };
  if (input.fragmentos) {
    total = input.fragmentos.length;
    changes.push({ path: `apps/${archivo}`, content: json({ ...header, fragmentos: input.fragmentos }) });
  } else {
    // solo cambió la información: se actualiza la cabecera del archivo de fuentes
    const prev = await readJson<any>(`apps/${archivo}`);
    if (prev) changes.push({ path: `apps/${archivo}`, content: json({ ...prev, ...header, url: prev.url || header.url }) });
  }
  const idxEntry: FuenteIndexEntry = {
    ...(index.fuentes.find((f) => f.id === fuenteId) || {}),
    id: fuenteId,
    nombre: app.nombre,
    icono: app.icono,
    descripcion: app.descripcion,
    tags: header.tags,
    archivo,
    total,
    app: app.slug,
    ...(app.alias?.length ? { alias: app.alias } : {}),
  } as FuenteIndexEntry;
  if (!app.alias?.length) delete idxEntry.alias;
  if (app.oculto) idxEntry.oculto = true;
  else delete idxEntry.oculto;
  if (!idxEntry.url) idxEntry.url = header.url;
  index.fuentes = index.fuentes.some((f) => f.id === fuenteId) ? index.fuentes.map((f) => (f.id === fuenteId ? idxEntry : f)) : [...index.fuentes, idxEntry];
  index.actualizado = today();

  changes.push({ path: "apps/apps.json", content: json(catalog) });
  changes.push({ path: "apps/fuentes/index.json", content: json(index) });
  return commitFiles(changes, `${input.isNew ? "Apps: publicar" : "Apps: actualizar"} ${app.nombre} (@${app.slug})`, onStep);
}

export async function setHidden(slug: string, hidden: boolean): Promise<string> {
  const { catalog, index } = await loadRemoteState();
  const app = catalog.apps.find((a) => a.slug === slug);
  if (!app) throw new GitHubError("Esa app ya no está en el catálogo.");
  catalog.apps = catalog.apps.map((a) => (a.slug === slug ? { ...a, oculto: hidden || undefined } : a));
  index.fuentes = index.fuentes.map((f) => (f.app === slug || f.id === app.fuente ? { ...f, oculto: hidden || undefined } : f));
  return commitFiles(
    [
      { path: "apps/apps.json", content: json(catalog) },
      { path: "apps/fuentes/index.json", content: json(index) },
    ],
    `Apps: ${hidden ? "ocultar" : "mostrar"} @${slug}`,
  );
}

export async function deleteApp(slug: string): Promise<string> {
  const { catalog, index } = await loadRemoteState();
  const app = catalog.apps.find((a) => a.slug === slug);
  if (!app) throw new GitHubError("Esa app ya no está en el catálogo.");
  const files = await listFolder(`apps/${slug}`);
  const fuente = index.fuentes.find((f) => f.app === slug || f.id === app.fuente);
  const changes: FileChange[] = files.map((path) => ({ path, delete: true as const }));
  if (fuente) changes.push({ path: `apps/${fuente.archivo}`, delete: true });
  catalog.apps = catalog.apps.filter((a) => a.slug !== slug);
  index.fuentes = index.fuentes.filter((f) => f !== fuente);
  changes.push({ path: "apps/apps.json", content: json(catalog) }, { path: "apps/fuentes/index.json", content: json(index) });
  return commitFiles(changes, `Apps: eliminar @${slug}`);
}

/** Espera a que Cloudflare publique el cambio (revisa el catálogo publicado cada 5 s). */
export async function waitForCloudflare(check: (apps: CatalogApp[]) => boolean, timeoutMs = 240000, signal?: AbortSignal): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (signal?.aborted) return false;
    try {
      const r = await fetch(`${PROD_APPS_ORIGIN}/apps.json?t=${Date.now()}`, { cache: "no-store" });
      if (r.ok && check(((await r.json()).apps || []) as CatalogApp[])) return true;
    } catch {}
    await new Promise((res) => setTimeout(res, 5000));
  }
  return false;
}
