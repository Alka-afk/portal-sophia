/**
 * Asistente Cinnabot: el chat de estudio de Sophia.
 *
 * Un chat de verdad (conversaciones, respuesta en vivo, adjuntos, voz) que además HACE cosas en el portal:
 * apuntes en Cuadernos y Apuntes Médicos, cuadernos nuevos, preguntas y flashcards, horario y notas de
 * Mi semestre, exámenes y recordatorios, archivos de la Biblioteca, conversión de archivos, artículos,
 * imágenes y memoria. El servidor (/api/cinnabot, src/shared/agente.ts) decide y ejecuta; aquí se ven las
 * tarjetas y se hacen las acciones que necesitan el archivo del navegador (convertir, guardar).
 */
import React from "react";
import { useApp } from "../../context/AppContext";
import { CinnabotAvatar, CinnabotLogo, type LogoMood } from "../CinnabotLogo";
import { MarkdownMensaje } from "../ChatMessage";
import { CitationChips, FuentesBar, useFuentes } from "../FuentesPanel";
import { compactar, Pasos, TarjetaChat, type AccionesTarjeta, type Paso, type Tarjeta } from "./Tarjetas";
import { convertirArchivo, imprimirComoPdf, pesoLegible, SALIDAS, subirABiblioteca, textoDePdf, tipoDe, type Formato } from "../../lib/convertir";
import { readFileAsDataUrl } from "../../lib/fileExtract";
import { chatWithCinnabotStream, transcribeVoice } from "../../lib/geminiClient";
import { toast } from "../../lib/toast";

/* ------------------------------ tipos ------------------------------ */
interface Mensaje {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  adjunto?: { nombre: string; tipo: string; size: number };
  herramienta?: string;
  tarjetas?: Tarjeta[];
  pasos?: Paso[];
  provider?: string;
  citations?: any[];
  searched?: number;
  thinkingMode?: boolean;
  error?: boolean;
  // conversaciones de la versión anterior
  fileName?: string;
  flashcards?: any[];
  quiz?: any[];
  generatedImageUrl?: string;
}
interface Sesion {
  id: string;
  topic: string;
  date: string;
  messages: Mensaje[];
}
interface Adjunto {
  file: File;
  tipo: ReturnType<typeof tipoDe>;
  preview?: string;
  texto?: string;
  base64?: string;
  mime?: string;
  listo: boolean;
}
interface Vivo {
  texto: string;
  pasos: Paso[];
  tarjetas: Tarjeta[];
  estado: "pensando" | "haciendo" | "escribiendo";
}

/* ------------------------------ comandos «/» ------------------------------ */
interface Comando {
  cmd: string;
  h: string;
  icono: string;
  nombre: string;
  ayuda: string;
  plantilla?: string;
  enviar?: string;
  adjunto?: boolean;
}
const COMANDOS: Comando[] = [
  { cmd: "apunte", h: "crear_apunte", icono: "📓", nombre: "Apunte en un cuaderno", ayuda: "Lo escribo en tus Cuadernos (de un tema, de esta conversación o del archivo)", plantilla: "Crea un apunte sobre " },
  { cmd: "agregar", h: "agregar_a_apunte", icono: "➕", nombre: "Agregar a un apunte", ayuda: "Sumo contenido al último apunte de un cuaderno", plantilla: "Agrega a mi apunte de " },
  { cmd: "cuaderno", h: "crear_cuaderno", icono: "📒", nombre: "Cuaderno nuevo", ayuda: "Una materia nueva en Cuadernos", plantilla: "Crea el cuaderno " },
  { cmd: "nota", h: "apunte_medico", icono: "📝", nombre: "Nota en Apuntes Médicos", ayuda: "Un resumen escrito que queda en Apuntes Médicos", plantilla: "Haz una nota en Apuntes Médicos sobre " },
  { cmd: "preguntas", h: "crear_preguntas", icono: "❓", nombre: "Preguntas tipo examen", ayuda: "Quiz que respondes aquí y queda como banco", plantilla: "Hazme 8 preguntas de " },
  { cmd: "flashcards", h: "flashcards", icono: "🃏", nombre: "Flashcards", ayuda: "Tarjetas para memorizar que se giran", plantilla: "Hazme flashcards de " },
  { cmd: "horario", h: "ver_horario", icono: "📅", nombre: "Mi horario", ayuda: "Clases, exámenes y recordatorios", enviar: "¿Qué tengo hoy?" },
  { cmd: "notas", h: "ver_notas", icono: "📊", nombre: "Mis notas", ayuda: "Promedios y cuánto te falta para pasar", enviar: "¿Cómo voy con mis notas?" },
  { cmd: "examen", h: "agregar_examen", icono: "🗓️", nombre: "Anotar un examen", ayuda: "Materia, fecha y % en Mi semestre", plantilla: "Anota el examen de " },
  { cmd: "recordatorio", h: "agregar_recordatorio", icono: "🔔", nombre: "Recordatorio", ayuda: "Queda en el calendario de Mi semestre", plantilla: "Recuérdame " },
  { cmd: "prep", h: "preparar_examen", icono: "🎯", nombre: "Preparar un examen", ayuda: "Guía y preguntas para un examen anotado", plantilla: "Prepárame para el examen de " },
  { cmd: "biblioteca", h: "buscar_biblioteca", icono: "📁", nombre: "Traer de la Biblioteca", ayuda: "PDF y Word que subiste", plantilla: "Tráeme los archivos de " },
  { cmd: "buscar", h: "buscar_apunte", icono: "🔎", nombre: "Buscar en mis cuadernos", ayuda: "Por materia, fecha o tema", plantilla: "Busca mi apunte de " },
  { cmd: "malla", h: "ver_malla", icono: "🎓", nombre: "Mi carrera (malla)", ayuda: "En qué semestre vas, créditos y lo que se viene", enviar: "¿Qué se me viene el próximo semestre?" },
  { cmd: "articulos", h: "articulos", icono: "🔬", nombre: "Artículos científicos", ayuda: "Europe PMC y PubMed", plantilla: "Busca artículos sobre " },
  { cmd: "imagen", h: "generar_imagen", icono: "🎨", nombre: "Ilustración con IA", ayuda: "Un dibujo nuevo para entender algo", plantilla: "Dibuja " },
  { cmd: "fotos", h: "buscar_imagenes", icono: "🖼️", nombre: "Fotos y diagramas reales", ayuda: "Imágenes de Wikimedia", plantilla: "Muéstrame imágenes de " },
  { cmd: "convertir", h: "convertir", icono: "🔄", nombre: "Convertir el archivo", ayuda: "Foto→PDF, PDF→imágenes o texto, Word→PDF…", plantilla: "Convierte este archivo a PDF", adjunto: true },
  { cmd: "guardar", h: "guardar_biblioteca", icono: "📥", nombre: "Guardar en la Biblioteca", ayuda: "El archivo adjunto queda en tu Biblioteca", plantilla: "Guarda este archivo en mi biblioteca", adjunto: true },
  { cmd: "memoria", h: "memoria", icono: "🧠", nombre: "Qué sé de ti", ayuda: "Lo que recuerdo de tu estudio (y olvidar)", enviar: "¿Qué sabes de mí?" },
];
const POR_H = new Map(COMANDOS.map((c) => [c.h, c]));

/** Tarjetas de la pantalla de inicio: lo que Cinnabot sabe hacer. */
const CAPACIDADES: { icono: string; titulo: string; texto: string; h?: string; plantilla?: string; enviar?: string; adjuntar?: boolean }[] = [
  { icono: "📓", titulo: "Apuntes y cuadernos", texto: "Escribo apuntes en tus Cuadernos o en Apuntes Médicos, y creo cuadernos nuevos.", h: "crear_apunte", plantilla: "Crea un apunte sobre " },
  { icono: "❓", titulo: "Preguntas y flashcards", texto: "Quiz tipo examen que respondes aquí, y tarjetas para memorizar.", h: "crear_preguntas", plantilla: "Hazme 8 preguntas de " },
  { icono: "🗓️", titulo: "Mi semestre", texto: "Tu horario, tus notas, exámenes y recordatorios. Te preparo para cada examen.", enviar: "¿Qué tengo esta semana?" },
  { icono: "📁", titulo: "Tu biblioteca", texto: "Te traigo tus PDF y Word, y guardo los archivos que me pases.", h: "buscar_biblioteca", plantilla: "Tráeme los archivos de " },
  { icono: "🔄", titulo: "Convertir archivos", texto: "Foto → PDF, PDF → imágenes o texto, Word → PDF. Adjunta y elige.", adjuntar: true },
  { icono: "📎", titulo: "Leer tus archivos", texto: "Adjunta un PDF, Word o foto de la clase: lo resumo o hago apuntes y preguntas.", adjuntar: true },
  { icono: "🔬", titulo: "Artículos", texto: "Busco evidencia en Europe PMC y PubMed y te la resumo.", h: "articulos", plantilla: "Busca artículos sobre " },
  { icono: "🎨", titulo: "Imágenes y esquemas", texto: "Diagramas, fotos reales o ilustraciones para entender mejor.", h: "buscar_imagenes", plantilla: "Muéstrame imágenes de " },
];
const SUGERENCIAS = ["¿Qué tengo hoy?", "¿Cuánto me falta para pasar?", "Explícame el ciclo cardíaco con un diagrama", "Hazme flashcards de antibióticos"];

/* ------------------------------ utilidades ------------------------------ */
const nid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const horaAhora = () => new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
const horaBogota = () => Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Bogota", hour: "numeric", hourCycle: "h23" }).format(new Date()));
const saludo = () => {
  const h = horaBogota();
  return h < 5 ? "¿Estudiando de madrugada" : h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
};
const esBienvenida = (m: Mensaje) => m.role === "assistant" && /^m-welcome/.test(m.id || "");
const tituloDe = (t: string) => {
  const s = t.replace(/\s+/g, " ").trim();
  return s.length > 46 ? s.slice(0, 44).trimEnd() + "…" : s || "Conversación";
};
const resumenTarjeta = (t: Tarjeta) =>
  ({ apunte: `apunte «${t.titulo}» en ${t.cuaderno}`, banco: `${t.n} preguntas «${t.titulo}»`, flashcards: `flashcards de ${t.tema}`, examen: `examen ${t.titulo} de ${t.materia} el ${t.fecha}`, archivos: `archivos: ${(t.items || []).map((x: any) => x.nombre).join(", ")}`, apunte_medico: `nota «${t.titulo}» en Apuntes Médicos`, cuaderno: `cuaderno ${t.nombre}` } as Record<string, string>)[t.tipo] || t.tipo;
const dataUrl = (f: Blob) => new Promise<string>((ok, mal) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result));
  r.onerror = () => mal(r.error);
  r.readAsDataURL(f);
});
const FORMATO: Record<string, Formato> = { pdf: "pdf", png: "png", jpg: "jpg", jpeg: "jpg", webp: "webp", txt: "txt", texto: "txt", text: "txt", imagen: "png", imagenes: "png", image: "png" };

/** Prepara el adjunto: lo que se manda a la IA (texto o imagen chica). El archivo original queda en el navegador. */
async function prepararAdjunto(file: File): Promise<Adjunto> {
  const tipo = tipoDe(file);
  const a: Adjunto = { file, tipo, listo: true };
  try {
    if (tipo === "imagen") {
      a.base64 = String(await readFileAsDataUrl(file));
      a.preview = a.base64;
      a.mime = "image/jpeg";
    } else if (tipo === "pdf") {
      a.texto = (await textoDePdf(file, 60_000)).slice(0, 60_000);
      if (a.texto.replace(/— Página \d+ —|\s/g, "").length < 200 && file.size < 4_000_000) {
        a.base64 = await dataUrl(file); // escaneado: la IA lo lee como documento
        a.mime = "application/pdf";
      }
    } else if (tipo === "word") {
      const mod: any = await import("mammoth/mammoth.browser.js");
      a.texto = String((await (mod.default || mod).extractRawText({ arrayBuffer: await file.arrayBuffer() })).value || "").slice(0, 60_000);
    } else if (tipo === "texto") a.texto = (await file.text()).slice(0, 60_000);
  } catch (e) {
    console.warn("Adjunto:", e);
  }
  return a;
}

/** Lee la respuesta en vivo de /api/cinnabot. */
async function hablarConCinnabot(body: any, on: { ev: (o: any) => void }, signal: AbortSignal): Promise<{ provider?: string } | "sin-ruta"> {
  const res = await fetch("/api/cinnabot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  if (res.status === 404 || res.status === 405) return "sin-ruta";
  if (!/ndjson/.test(res.headers.get("content-type") || "")) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error || `Error ${res.status}`);
  }
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let fin: any = null;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      let o: any;
      try {
        o = JSON.parse(line);
      } catch {
        continue;
      }
      if (o.error) throw new Error(o.error);
      if (o.done) fin = o;
      else on.ev(o);
    }
  }
  if (!fin) throw new Error("Se cortó la conexión. ¿Me lo repites?");
  return fin;
}

/* ------------------------------ componente ------------------------------ */
export function AsistenteCinnabot() {
  const app: any = useApp();
  const { studySessions = [], activeSessionId, setActiveSessionId, saveStudySession, deleteStudySession, addNote, setActiveTab } = app;
  const fuentes = useFuentes();

  const [nueva, setNueva] = React.useState(false);
  const sesion: Sesion | null = nueva ? null : studySessions.find((s: Sesion) => s.id === activeSessionId) || null;
  // los saludos automáticos del inicio (versión anterior) no se muestran: la pantalla de inicio ya saluda
  const todos: Mensaje[] = sesion?.messages || [];
  const primero = todos.findIndex((m) => m.role === "user");
  const mensajes: Mensaje[] = primero < 0 ? [] : todos.slice(primero).filter((m) => !esBienvenida(m));

  const [texto, setTexto] = React.useState("");
  const [herramienta, setHerramienta] = React.useState<string | null>(null);
  const [adjunto, setAdjunto] = React.useState<Adjunto | null>(null);
  const [preparando, setPreparando] = React.useState(false);
  const [vivo, setVivo] = React.useState<Vivo | null>(null);
  const [aFondo, setAFondo] = React.useState(false);
  const [lista, setLista] = React.useState(false); // conversaciones (en celular)
  const [listaPc, setListaPc] = React.useState(() => {
    try {
      return localStorage.getItem("cb_lista") !== "0";
    } catch {
      return true;
    }
  });
  const [busca, setBusca] = React.useState("");
  const [arrastrando, setArrastrando] = React.useState(false);
  const [grabando, setGrabando] = React.useState<"no" | "si" | "transcribiendo">("no");
  const [humor, setHumor] = React.useState<LogoMood>("idle");

  const caja = React.useRef<HTMLTextAreaElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const pegado = React.useRef(true); // ¿está mirando el final?
  const abortar = React.useRef<AbortController | null>(null);
  const archivos = React.useRef(new Map<string, File>()); // id del mensaje → archivo (solo en esta visita)
  const sesionesRef = React.useRef<Sesion[]>(studySessions);
  sesionesRef.current = studySessions;
  const grabador = React.useRef<MediaRecorder | null>(null);
  const ocupado = !!vivo;

  React.useEffect(() => {
    try {
      localStorage.setItem("cb_lista", listaPc ? "1" : "0");
    } catch {}
  }, [listaPc]);

  /* ---------- desplazamiento ---------- */
  const alFinal = React.useCallback((suave = true) => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: suave ? "smooth" : "auto" });
  }, []);
  const mensajesRef = React.useRef(0);
  mensajesRef.current = mensajes.length;
  React.useEffect(() => {
    if (pegado.current && (mensajes.length || vivo)) alFinal(false);
  }, [vivo, mensajes.length, alFinal]);
  React.useEffect(() => {
    pegado.current = true;
    requestAnimationFrame(() => (mensajesRef.current ? alFinal(false) : scroller.current?.scrollTo({ top: 0 })));
  }, [activeSessionId, nueva, alFinal]);

  /* ---------- cuadro de texto ---------- */
  React.useEffect(() => {
    const el = caja.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(220, el.scrollHeight) + "px";
  }, [texto]);
  const escribir = React.useCallback((t: string) => {
    setTexto(t);
    requestAnimationFrame(() => {
      const el = caja.current;
      if (el) (el.focus(), el.setSelectionRange(t.length, t.length));
    });
  }, []);

  // texto que dejó otra sección para preguntarle a Cinnabot (ej. «Preguntarle por esta materia» en la malla)
  React.useEffect(() => {
    try {
      const b = localStorage.getItem("cinnabot:borrador");
      if (b) {
        localStorage.removeItem("cinnabot:borrador");
        setNueva(true);
        escribir(b);
      }
    } catch {}
  }, [escribir]);

  /* ---------- navegar a otra sección ---------- */
  const abrir = React.useCallback(
    (seccion: string, extra: { cuaderno?: string } = {}) => {
      if (extra.cuaderno) {
        try {
          history.replaceState(history.state, "", `/?cuaderno=${encodeURIComponent(extra.cuaderno)}`);
        } catch {}
      }
      setActiveTab(seccion);
    },
    [setActiveTab],
  );

  /* ---------- guardar en la conversación ---------- */
  const guardarSesion = React.useCallback(
    (s: Sesion) => {
      saveStudySession(s);
    },
    [saveStudySession],
  );

  /* ---------- acciones que hace el navegador ---------- */
  const accionCliente = React.useCallback(
    async (h: string, a: any, file: File | undefined, poner: (key: string, t: Tarjeta | null) => void, tema: string) => {
      const key = nid("c");
      if (h === "convertir") {
        if (!file) return poner(key, { tipo: "conversion", estado: "error", entrada: "sin archivo", formato: a?.formato || "pdf", error: "Adjunta el archivo que quieres convertir." });
        const t = tipoDe(file);
        let f: Formato = FORMATO[String(a?.formato || "").toLowerCase()] || "pdf";
        if (!SALIDAS[t]?.includes(f)) f = SALIDAS[t]?.[0] as Formato;
        if (!f) return poner(key, { tipo: "conversion", estado: "error", entrada: file.name, formato: "?", error: "Ese tipo de archivo no lo sé convertir (sí: fotos, PDF, Word y texto)." });
        const base = { tipo: "conversion", entrada: file.name, size: file.size, formato: f };
        poner(key, { ...base, estado: "haciendo", progreso: 0 });
        try {
          const r = await convertirArchivo(file, f, (p) => poner(key, { ...base, estado: "haciendo", progreso: p }));
          poner(key, { ...base, estado: "listo", salida: r.nombre, url: URL.createObjectURL(r.blob), docId: r.docId, size: r.blob.size });
        } catch (e: any) {
          poner(key, { ...base, estado: "error", error: e?.message || "No se pudo." });
        }
        return;
      }
      if (h === "guardar_biblioteca") {
        if (!file) return poner(key, { tipo: "guardado", estado: "error", nombre: "", error: "Adjunta el archivo que quieres guardar." });
        const materia = String(a?.materia || tema || "General").slice(0, 60);
        poner(key, { tipo: "guardado", estado: "haciendo", nombre: file.name, materia, progreso: 0 });
        try {
          const d = await subirABiblioteca(file, materia, (p) => poner(key, { tipo: "guardado", estado: "haciendo", nombre: file.name, materia, progreso: p }));
          poner(key, { tipo: "guardado", estado: "listo", nombre: d.nombre, id: d.id, materia: d.materia });
        } catch (e: any) {
          poner(key, { tipo: "guardado", estado: "error", nombre: file.name, error: e?.message || "No se pudo subir." });
        }
        return;
      }
      if (h === "buscar_imagenes") return poner(key, { tipo: "imagenes", consulta: String(a?.consulta || a?.tema || tema).slice(0, 120) });
      if (h === "abrir") {
        const s = String(a?.seccion || "");
        if (["semestre", "cuadernos", "apuntes", "biblioteca", "preguntas", "apps", "hub", "perfil", "horario", "calculadora"].includes(s)) setTimeout(() => abrir(s), 1400);
      }
    },
    [abrir],
  );

  /* ---------- una vuelta de conversación ---------- */
  const correr = React.useCallback(
    async (s: Sesion, historial: Mensaje[], o: { herramienta?: string; adj?: Adjunto | null; textoFuentes?: string }) => {
      const usuario = historial[historial.length - 1];
      const ctl = new AbortController();
      abortar.current = ctl;
      pegado.current = true;
      setHumor("thinking");
      const v: Vivo = { texto: "", pasos: [], tarjetas: [], estado: "pensando" };
      const claves: string[] = [];
      const pendientes: Promise<void>[] = [];
      let raf = 0;
      const pintar = () => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          setVivo({ ...v, pasos: [...v.pasos], tarjetas: [...v.tarjetas] });
        });
      };
      const poner = (key: string, t: Tarjeta | null) => {
        const i = claves.indexOf(key);
        if (i < 0) {
          if (!t) return;
          claves.push(key);
          v.tarjetas.push(t);
        } else if (t) v.tarjetas[i] = t;
        pintar();
      };
      setVivo(v);

      // fuentes del portal (apuntes, horario, páginas…) para la pregunta
      let rf: any = null;
      try {
        rf = !o.adj && usuario.content.trim() ? fuentes.retrieve(o.textoFuentes || usuario.content) : null;
      } catch {}

      const paraIa = historial.slice(-16).map((m, k, arr) => {
        const ultimo = k === arr.length - 1;
        const extra = m.tarjetas?.length ? `\n\n[En el chat se mostró: ${m.tarjetas.map(resumenTarjeta).join("; ")}]` : "";
        const base: any = { role: m.role, content: (m.content || "") + extra };
        if (ultimo && o.adj) {
          base.fileName = o.adj.file.name;
          base.fileType = o.adj.tipo;
          if (o.adj.texto) base.extractedText = o.adj.texto;
          if (o.adj.base64) (base.imageBase64 = o.adj.base64), (base.imageMime = o.adj.mime);
        }
        if (ultimo && rf?.context) base.sourcesContext = rf.context;
        return base;
      });
      const body = {
        messages: paraIa,
        topic: s.topic,
        highThinking: aFondo,
        herramienta: o.herramienta,
        adjunto: o.adj ? { nombre: o.adj.file.name, tipo: o.adj.file.type || o.adj.tipo, size: o.adj.file.size } : undefined,
        reference: rf && rf.broad && rf.mentioned?.length ? fuentes.fullText(rf.mentioned) || undefined : undefined,
      };

      let provider: string | undefined;
      let error = false;
      try {
        const r = await hablarConCinnabot(
          body,
          {
            ev: (e) => {
              if (e.paso) {
                const i = v.pasos.findIndex((p) => p.id === e.paso.id);
                if (i < 0) v.pasos.push(e.paso);
                else v.pasos[i] = e.paso;
                v.estado = "haciendo";
                setHumor(e.paso.estado === "listo" ? "happy" : "thinking");
              } else if (e.tarjeta) {
                const t = e.tarjeta as Tarjeta;
                if (t.tipo === "apunte_medico") {
                  addNote({ title: t.titulo, subject: t.materia, tags: t.tags || ["Cinnabot"], content: t.contenido, isStarred: false });
                }
                poner(nid("t"), t);
              } else if (e.cliente) {
                pendientes.push(accionCliente(e.cliente.h, e.cliente.a, o.adj?.file || archivos.current.get(usuario.id), poner, s.topic));
              } else if (typeof e.d === "string") {
                v.texto += e.d;
                v.estado = "escribiendo";
                setHumor("talking");
              }
              pintar();
            },
          },
          ctl.signal,
        );
        if (r === "sin-ruta") {
          // portal sin la ruta nueva (ej. versión vieja publicada): el chat de siempre
          await chatWithCinnabotStream({ messages: paraIa, highThinking: aFondo, topic: s.topic, reference: body.reference }, (full) => ((v.texto = full), (v.estado = "escribiendo"), pintar()), (m) => (provider = m.provider));
        } else provider = r.provider;
      } catch (e: any) {
        if (e?.name === "AbortError") v.texto += v.texto ? "\n\n_(detenido)_" : "_(detenido)_";
        else {
          error = true;
          v.texto += `${v.texto ? "\n\n" : ""}⚠️ ${e?.message || "No pude responder ahora."}`;
        }
      }
      await Promise.allSettled(pendientes);
      if (raf) cancelAnimationFrame(raf);
      const resp: Mensaje = {
        id: nid("m"),
        role: "assistant",
        content: v.texto.trim(),
        timestamp: horaAhora(),
        tarjetas: v.tarjetas.map(compactar).filter(Boolean) as Tarjeta[],
        pasos: v.pasos.length ? v.pasos : undefined,
        provider,
        citations: rf?.citations?.length ? rf.citations : undefined,
        searched: rf?.searched,
        thinkingMode: aFondo || undefined,
        error: error || undefined,
      };
      // las conversiones recién hechas siguen descargables mientras no se recargue
      const vivas = v.tarjetas.filter((t) => t.tipo === "conversion" && t.url);
      if (vivas.length) resp.tarjetas = resp.tarjetas!.map((t) => (t.tipo === "conversion" ? { ...t, url: vivas.find((x) => x.salida === t.salida)?.url } : t));
      const actual = sesionesRef.current.find((x) => x.id === s.id) || s;
      guardarSesion({ ...actual, messages: [...historial, resp] });
      setVivo(null);
      abortar.current = null;
      setHumor(error ? "idle" : "happy");
      setTimeout(() => setHumor("idle"), 2500);
    },
    [fuentes, aFondo, addNote, accionCliente, guardarSesion],
  );

  /* ---------- enviar ---------- */
  const enviar = React.useCallback(
    async (t: string, h?: string) => {
      const contenido = t.trim();
      const adj = adjunto;
      if ((!contenido && !adj) || ocupado || preparando) return;
      const herr = h || herramienta || undefined;
      const msg: Mensaje = {
        id: nid("m"),
        role: "user",
        content: contenido || (adj ? `Te mando «${adj.file.name}»` : ""),
        timestamp: horaAhora(),
        adjunto: adj ? { nombre: adj.file.name, tipo: adj.file.type || adj.tipo, size: adj.file.size } : undefined,
        herramienta: herr,
      };
      if (adj) archivos.current.set(msg.id, adj.file);
      let s = sesion;
      if (!s) {
        s = { id: nid("session"), topic: tituloDe(contenido || adj?.file.name || "Conversación"), date: new Date().toISOString(), messages: [] };
        setActiveSessionId(s.id);
        setNueva(false);
      } else if (!mensajes.length) s = { ...s, topic: tituloDe(contenido || adj?.file.name || s.topic) }; // la conversación toma el nombre de lo primero que se pregunta
      const historial = [...mensajes, msg];
      guardarSesion({ ...s, messages: historial });
      setTexto("");
      setHerramienta(null);
      setAdjunto(null);
      await correr(s, historial, { herramienta: herr, adj });
    },
    [adjunto, ocupado, preparando, herramienta, sesion, mensajes, setActiveSessionId, guardarSesion, correr],
  );

  const regenerar = React.useCallback(() => {
    if (!sesion || ocupado) return;
    const i = mensajes.map((m) => m.role).lastIndexOf("user");
    if (i < 0) return;
    const u = mensajes[i];
    const historial = mensajes.slice(0, i + 1);
    const file = archivos.current.get(u.id);
    (async () => {
      const adj = file ? await prepararAdjunto(file) : null;
      guardarSesion({ ...sesion, messages: historial });
      await correr(sesion, historial, { herramienta: u.herramienta, adj });
    })();
  }, [sesion, mensajes, ocupado, guardarSesion, correr]);

  /* ---------- convertir sin preguntar a la IA ---------- */
  const convertirYa = React.useCallback(
    async (f: Formato) => {
      if (!adjunto || ocupado) return;
      const file = adjunto.file;
      let s = sesion;
      if (!s) {
        s = { id: nid("session"), topic: tituloDe(`Convertir ${file.name}`), date: new Date().toISOString(), messages: [] };
        setActiveSessionId(s.id);
        setNueva(false);
      }
      const u: Mensaje = { id: nid("m"), role: "user", content: `Convierte «${file.name}» a ${f.toUpperCase()}`, timestamp: horaAhora(), adjunto: { nombre: file.name, tipo: file.type || adjunto.tipo, size: file.size }, herramienta: "convertir" };
      archivos.current.set(u.id, file);
      const historial = [...mensajes, u];
      guardarSesion({ ...s, messages: historial });
      setAdjunto(null);
      setTexto("");
      const v: Vivo = { texto: "", pasos: [], tarjetas: [], estado: "haciendo" };
      setVivo(v);
      let ultima: Tarjeta | null = null;
      await accionCliente("convertir", { formato: f }, file, (_k, t) => {
        ultima = t;
        setVivo({ ...v, tarjetas: t ? [t] : [] });
      }, s.topic);
      const tj = ultima as Tarjeta | null;
      const r: Mensaje = {
        id: nid("m"),
        role: "assistant",
        content: tj?.estado === "listo" ? `¡Listo! ☁️ Aquí está **${tj.salida}**.` : tj?.estado === "error" ? "Uy, no pude convertirlo 😿" : "",
        timestamp: horaAhora(),
        tarjetas: tj ? [tj] : [],
      };
      const actual = sesionesRef.current.find((x) => x.id === s!.id) || s;
      guardarSesion({ ...actual, messages: [...historial, r] });
      setVivo(null);
    },
    [adjunto, ocupado, sesion, mensajes, setActiveSessionId, guardarSesion, accionCliente],
  );

  /* ---------- adjuntar ---------- */
  const fileInput = React.useRef<HTMLInputElement>(null);
  const adjuntar = React.useCallback(async (file: File | null | undefined) => {
    if (!file) return;
    if (file.size > 40_000_000) return toast.error("Ese archivo pesa más de 40 MB.");
    setPreparando(true);
    setAdjunto({ file, tipo: tipoDe(file), listo: false });
    try {
      setAdjunto(await prepararAdjunto(file));
    } finally {
      setPreparando(false);
    }
    caja.current?.focus();
  }, []);

  /* ---------- dictado por voz ---------- */
  const dictar = React.useCallback(async () => {
    if (grabando === "si") return grabador.current?.stop();
    if (grabando !== "no") return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const partes: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setGrabando("transcribiendo");
        try {
          const audio = await dataUrl(new Blob(partes, { type: rec.mimeType || "audio/webm" }));
          const t = await transcribeVoice(audio, "Estudiante de medicina hablando en español.");
          if (t.trim()) escribir((texto ? texto.trimEnd() + " " : "") + t.trim());
        } catch (e: any) {
          toast.error(e?.message || "No te pude escuchar.");
        } finally {
          setGrabando("no");
        }
      };
      grabador.current = rec;
      rec.start();
      setGrabando("si");
      setHumor("listening");
      setTimeout(() => rec.state === "recording" && rec.stop(), 90_000);
    } catch {
      toast.error("No pude usar el micrófono (revisa el permiso).");
    }
  }, [grabando, texto, escribir]);
  React.useEffect(() => {
    if (grabando === "no" && humor === "listening") setHumor("idle");
  }, [grabando, humor]);

  /* ---------- menú «/» ---------- */
  const slash = /^\/(\S*)$/.exec(texto);
  const opcionesSlash = slash ? COMANDOS.filter((c) => c.cmd.startsWith(slash[1].toLowerCase()) || c.nombre.toLowerCase().includes(slash[1].toLowerCase())) : [];
  const [sel, setSel] = React.useState(0);
  React.useEffect(() => setSel(0), [texto]);
  const elegirComando = (c: Comando) => {
    if (c.enviar) {
      setTexto("");
      return enviar(c.enviar, c.h);
    }
    setHerramienta(c.h);
    escribir(c.plantilla || "");
    if (c.adjunto && !adjunto) fileInput.current?.click();
  };

  /* ---------- acciones de un mensaje ---------- */
  const refs = React.useRef(new Map<string, HTMLDivElement>());
  const aApuntes = (m: Mensaje) => {
    const h = /^#{1,3}\s+(.+)$/m.exec(m.content)?.[1]?.replace(/[*_`]/g, "") || tituloDe(sesion?.topic || "Apunte de Cinnabot");
    addNote({ title: h.slice(0, 90), subject: sesion?.topic || "General", tags: ["Cinnabot"], content: m.content, isStarred: false });
    toast.success("Guardado en Apuntes Médicos 📝");
  };
  const aPdf = (m: Mensaje) => {
    const el = refs.current.get(m.id);
    try {
      imprimirComoPdf(el?.innerHTML || m.content, tituloDe(sesion?.topic || "Cinnabot"));
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const leer = (m: Mensaje) => {
    const ss = window.speechSynthesis;
    if (!ss) return toast.info("Este navegador no lee en voz alta.");
    if (ss.speaking) return ss.cancel();
    const u = new SpeechSynthesisUtterance(m.content.replace(/```[\s\S]*?```/g, " ").replace(/[#*_`>|]/g, " ").slice(0, 4000));
    u.lang = "es-ES";
    const voz = ss.getVoices().find((v) => /^es/.test(v.lang) && /female|mujer|paulina|monica|helena|sabina/i.test(v.name)) || ss.getVoices().find((v) => /^es/.test(v.lang));
    if (voz) u.voice = voz;
    ss.speak(u);
  };
  const copiar = async (m: Mensaje) => {
    try {
      await navigator.clipboard.writeText(m.content);
      toast.success("Copiado");
    } catch {}
  };

  const acc: AccionesTarjeta = React.useMemo(() => ({ enviar: (t, h) => enviar(t, h), escribir, abrir }), [enviar, escribir, abrir]);

  /* ---------- conversaciones ---------- */
  const conversaciones = (studySessions as Sesion[])
    .filter((s) => s.messages?.some((m) => m.role === "user") || s.id === activeSessionId)
    .filter((s) => !busca.trim() || `${s.topic} ${s.messages?.map((m) => m.content).join(" ")}`.toLowerCase().includes(busca.toLowerCase()));
  const nuevaConversacion = () => {
    if (ocupado) return;
    setNueva(true);
    setLista(false);
    setTexto("");
    setHerramienta(null);
    requestAnimationFrame(() => caja.current?.focus());
  };
  const abrirConversacion = (id: string) => {
    if (ocupado) return;
    setNueva(false);
    setActiveSessionId(id);
    setLista(false);
  };
  const borrar = (s: Sesion) => {
    if (!confirm(`¿Borrar la conversación «${s.topic}»?`)) return;
    deleteStudySession(s.id);
  };
  const renombrar = (s: Sesion) => {
    const n = prompt("Nombre de la conversación", s.topic);
    if (n && n.trim()) guardarSesion({ ...s, topic: n.trim().slice(0, 60) });
  };

  const estadoTexto = vivo ? (vivo.estado === "pensando" ? "Pensando…" : vivo.estado === "haciendo" ? vivo.pasos.filter((p) => p.estado === "haciendo").map((p) => p.texto).pop() || "Trabajando…" : "Escribiendo…") : grabando === "si" ? "Te escucho…" : "Tu asistente de estudio";
  const herr = herramienta ? POR_H.get(herramienta) : null;
  const vacio = !mensajes.length && !vivo;

  /* ------------------------------ vista ------------------------------ */
  const Lista = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 p-3">
        <button type="button" onClick={nuevaConversacion} className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#6a9fe3] to-[#4f8ad6] px-3 py-2.5 text-[13px] font-extrabold text-white shadow-[0_6px_16px_-8px_rgba(79,138,214,0.8)] hover:brightness-105">
          <span className="material-symbols-outlined text-[18px]">edit_square</span>
          Nueva conversación
        </button>
      </div>
      <div className="px-3 pb-2">
        <div className="flex items-center gap-1.5 rounded-xl border border-sky-100 bg-white/80 px-2.5 py-1.5 dark:border-white/10 dark:bg-white/5">
          <span className="material-symbols-outlined text-[17px] text-sky-400">search</span>
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar conversaciones" className="w-full bg-transparent text-[12.5px] font-semibold text-slate-700 outline-none placeholder:text-slate-400 dark:text-sky-50" />
        </div>
      </div>
      <div className="cb-scroll min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
        {conversaciones.length === 0 && <div className="px-3 py-6 text-center text-[12px] font-semibold text-slate-400">{busca ? "Nada con eso" : "Aquí quedarán tus conversaciones ☁️"}</div>}
        {conversaciones.map((s) => {
          const activa = !nueva && s.id === activeSessionId;
          const ult = [...(s.messages || [])].reverse().find((m) => m.role === "user");
          return (
            <div key={s.id} className={`group relative flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 transition-colors ${activa ? "bg-sky-100/80 dark:bg-sky-400/15" : "hover:bg-sky-50 dark:hover:bg-white/5"}`} onClick={() => abrirConversacion(s.id)}>
              <span className={`material-symbols-outlined text-[18px] ${activa ? "text-sky-600 dark:text-sky-300" : "text-slate-300 dark:text-white/30"}`}>chat_bubble</span>
              <div className="min-w-0 flex-1">
                <div className={`truncate text-[12.5px] font-bold ${activa ? "text-sky-900 dark:text-sky-50" : "text-slate-700 dark:text-sky-100/85"}`}>{s.topic}</div>
                {ult && <div className="truncate text-[11px] font-medium text-slate-400">{ult.content}</div>}
              </div>
              <div className="hidden shrink-0 gap-0.5 group-hover:flex">
                <button type="button" title="Renombrar" onClick={(e) => (e.stopPropagation(), renombrar(s))} className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-sky-600 dark:hover:bg-white/10">
                  <span className="material-symbols-outlined text-[16px]">edit</span>
                </button>
                <button type="button" title="Borrar" onClick={(e) => (e.stopPropagation(), borrar(s))} className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-rose-500 dark:hover:bg-white/10">
                  <span className="material-symbols-outlined text-[16px]">delete</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      data-cinnabot-chat
      className="cb-chat relative flex h-[calc(100dvh-8rem)] overflow-hidden rounded-[28px] border border-sky-100/90 bg-gradient-to-b from-[#f5faff] via-white to-[#f1f8ff] shadow-[0_20px_60px_-30px_rgba(56,120,200,0.45)] md:h-[calc(100dvh-3.75rem)] dark:border-sky-400/10 dark:from-[#0d1a2d] dark:via-[#0f1d33] dark:to-[#0c1829]"
      onDragOver={(e) => (e.preventDefault(), setArrastrando(true))}
      onDragLeave={(e) => e.currentTarget === e.target && setArrastrando(false)}
      onDrop={(e) => {
        e.preventDefault();
        setArrastrando(false);
        adjuntar(e.dataTransfer.files?.[0]);
      }}
    >
      {/* conversaciones: columna en PC, cajón en celular */}
      {listaPc && <aside className="hidden w-[264px] shrink-0 border-r border-sky-100/80 bg-white/50 lg:block dark:border-white/5 dark:bg-white/[0.02]">{Lista}</aside>}
      {lista && (
        <div className="absolute inset-0 z-40 flex lg:hidden" onClick={() => setLista(false)}>
          <div className="h-full w-[82%] max-w-[300px] bg-white shadow-2xl dark:bg-[#0f1d33]" onClick={(e) => e.stopPropagation()}>
            {Lista}
          </div>
          <div className="flex-1 bg-slate-900/20" />
        </div>
      )}

      <section className="flex min-w-0 flex-1 flex-col">
        {/* encabezado */}
        <header className="flex items-center gap-2.5 border-b border-sky-100/70 px-3 py-2.5 sm:px-4 dark:border-white/5">
          <button type="button" onClick={() => (window.innerWidth >= 1024 ? setListaPc((x) => !x) : setLista(true))} className="cursor-pointer rounded-xl p-1.5 text-sky-600 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-white/5" title="Conversaciones">
            <span className="material-symbols-outlined text-[22px]">{listaPc ? "left_panel_close" : "left_panel_open"}</span>
          </button>
          <div className="relative">
            <CinnabotAvatar size={40} mood={humor} />
            <span className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-[#0f1d33] ${ocupado ? "bg-amber-400" : "bg-emerald-400"}`} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-[15px] leading-tight font-extrabold text-slate-800 dark:text-sky-50">{sesion && !vacio ? sesion.topic : "Cinnabot"}</div>
            <div className="truncate text-[11.5px] font-semibold text-sky-600/80 dark:text-sky-300/70">{estadoTexto}</div>
          </div>
          <button
            type="button"
            onClick={() => setAFondo((x) => !x)}
            className={`hidden cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11.5px] font-extrabold transition-colors sm:inline-flex ${aFondo ? "border-violet-300 bg-violet-100 text-violet-700 dark:border-violet-400/40 dark:bg-violet-400/15 dark:text-violet-200" : "border-sky-100 bg-white text-slate-500 hover:text-sky-700 dark:border-white/10 dark:bg-white/5 dark:text-sky-200/70"}`}
            title="Razona más (más lento, mejor para casos clínicos y temas difíciles)"
          >
            <span className="material-symbols-outlined text-[16px]">psychology</span>
            Pensar a fondo
          </button>
          <button type="button" onClick={nuevaConversacion} className="cursor-pointer rounded-xl p-1.5 text-sky-600 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-white/5" title="Nueva conversación">
            <span className="material-symbols-outlined text-[22px]">edit_square</span>
          </button>
        </header>

        {/* mensajes */}
        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            pegado.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          }}
          className="cb-scroll cb-fondo min-h-0 flex-1 overflow-y-auto"
        >
          {vacio ? (
            <div className="mx-auto flex max-w-[980px] flex-col items-center px-4 pt-8 pb-6 sm:pt-12">
              <div className="w-[150px] sm:w-[170px]">
                <CinnabotLogo mood={humor} />
              </div>
              <h2 className="mt-3 text-center font-display text-[24px] font-extrabold text-slate-800 sm:text-[28px] dark:text-sky-50">
                {saludo()}, <span className="bg-gradient-to-r from-[#4f8ad6] to-[#38c6e8] bg-clip-text text-transparent">Sophia</span>
                {horaBogota() < 5 ? "?" : ""} ☁️
              </h2>
              <p className="mt-1 max-w-md text-center text-[13.5px] font-semibold text-slate-500 dark:text-sky-200/65">Pregúntame lo que quieras de medicina, o pídeme que haga algo en tu portal. Escribe <b className="text-sky-600 dark:text-sky-300">/</b> para ver todo lo que sé hacer.</p>
              <div className="mt-6 grid w-full grid-cols-2 gap-2 sm:gap-2.5 xl:grid-cols-4">
                {CAPACIDADES.map((c) => (
                  <button
                    key={c.titulo}
                    type="button"
                    onClick={() => {
                      if (c.adjuntar) return fileInput.current?.click();
                      if (c.enviar) return enviar(c.enviar);
                      setHerramienta(c.h || null);
                      escribir(c.plantilla || "");
                    }}
                    className="group cursor-pointer rounded-2xl border border-sky-100 bg-white/85 p-3 text-left sm:p-3.5 shadow-[0_4px_18px_-12px_rgba(56,120,200,0.5)] transition-all hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-[0_10px_26px_-14px_rgba(56,120,200,0.6)] dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-sky-400/40"
                  >
                    <div className="mb-1.5 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-100 to-cyan-50 text-lg dark:from-sky-400/20 dark:to-cyan-300/10">{c.icono}</div>
                    <div className="text-[13px] font-extrabold text-slate-800 dark:text-sky-50">{c.titulo}</div>
                    <div className="mt-0.5 hidden text-[11.5px] leading-snug font-medium text-slate-500 sm:block dark:text-sky-200/60">{c.texto}</div>
                  </button>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {SUGERENCIAS.map((s) => (
                  <button key={s} type="button" onClick={() => enviar(s)} className="cursor-pointer rounded-full border border-sky-200 bg-white/80 px-3 py-1.5 text-[12px] font-bold text-sky-700 hover:bg-sky-50 dark:border-sky-400/25 dark:bg-white/5 dark:text-sky-100 dark:hover:bg-white/10">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-[1280px] space-y-6 px-2.5 py-5 sm:px-5">
              {mensajes.map((m, k) => (
                <Burbuja
                  key={m.id || k}
                  m={m}
                  ultimo={k === mensajes.length - 1 && !vivo}
                  acc={acc}
                  refEl={(el) => (el ? refs.current.set(m.id, el) : refs.current.delete(m.id))}
                  onCopiar={() => copiar(m)}
                  onApuntes={() => aApuntes(m)}
                  onCuaderno={() => enviar("Guarda tu última respuesta como apunte en un cuaderno", "crear_apunte")}
                  onPdf={() => aPdf(m)}
                  onLeer={() => leer(m)}
                  onRegenerar={regenerar}
                />
              ))}
              {vivo && (
                <Hoja mood={humor} derecha={<span className="text-[11px] font-bold text-sky-500">{vivo.estado === "escribiendo" ? "escribiendo…" : vivo.estado === "haciendo" ? "trabajando…" : "pensando…"}</span>}>
                  <div className="min-w-0">
                    <Pasos pasos={vivo.pasos} />
                    {vivo.tarjetas.length > 0 && (
                      <div className="mb-2 space-y-2">
                        {vivo.tarjetas.map((t, i) => (
                          <TarjetaChat key={i} t={t} acc={acc} />
                        ))}
                      </div>
                    )}
                    {vivo.texto ? (
                      <MarkdownMensaje content={vivo.texto} streaming leccion />
                    ) : (
                      vivo.estado !== "haciendo" && (
                        <div className="inline-flex items-center gap-1.5 py-2">
                          <span className="cb-punto" />
                          <span className="cb-punto" style={{ animationDelay: ".15s" }} />
                          <span className="cb-punto" style={{ animationDelay: ".3s" }} />
                        </div>
                      )
                    )}
                  </div>
                </Hoja>
              )}
            </div>
          )}
        </div>

        {/* compositor */}
        <div className="relative px-2.5 pt-1 pb-2.5 sm:px-4 sm:pb-3.5">
          <div className="mx-auto max-w-[1280px]">
            {opcionesSlash.length > 0 && (
              <div className="cb-scroll absolute right-3 bottom-full left-3 z-30 mx-auto mb-1 max-h-[46vh] max-w-[1260px] overflow-y-auto rounded-2xl border border-sky-100 bg-white p-1.5 shadow-[0_18px_50px_-20px_rgba(30,64,120,0.45)] dark:border-white/10 dark:bg-[#11203a]" role="listbox">
                <div className="px-2.5 pt-1 pb-1.5 text-[10.5px] font-black tracking-wider text-slate-400 uppercase">Lo que puedo hacer</div>
                {opcionesSlash.map((c, i) => (
                  <button
                    key={c.cmd}
                    type="button"
                    role="option"
                    aria-selected={i === sel}
                    onMouseEnter={() => setSel(i)}
                    onClick={() => elegirComando(c)}
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left ${i === sel ? "bg-sky-50 dark:bg-white/10" : ""}`}
                  >
                    <span className="text-lg">{c.icono}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-slate-800 dark:text-sky-50">
                        {c.nombre} <span className="font-mono text-[11px] font-semibold text-slate-400">/{c.cmd}</span>
                      </div>
                      <div className="truncate text-[11.5px] font-medium text-slate-500 dark:text-sky-200/60">{c.ayuda}</div>
                    </div>
                    {c.adjunto && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-white/10 dark:text-sky-200">con archivo</span>}
                  </button>
                ))}
              </div>
            )}

            <div className={`rounded-[22px] border bg-white shadow-[0_10px_30px_-18px_rgba(56,120,200,0.6)] transition-colors dark:bg-[#12223a] ${arrastrando ? "border-sky-400 ring-4 ring-sky-200/60 dark:ring-sky-400/20" : "border-sky-200/80 focus-within:border-sky-300 dark:border-white/10 dark:focus-within:border-sky-400/40"}`}>
              <FuentesBar api={fuentes} input={texto} onPickMention={(alias) => escribir(texto.replace(/(^|\s)@([\wáéíóúñ-]*)$/i, `$1@${alias} `))} />
              {(herr || adjunto) && (
                <div className="flex flex-wrap items-center gap-1.5 px-3 pt-2.5">
                  {herr && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-sky-100 to-cyan-50 py-1 pr-1 pl-2.5 text-[12px] font-extrabold text-sky-800 dark:from-sky-400/20 dark:to-cyan-300/10 dark:text-sky-100">
                      {herr.icono} {herr.nombre}
                      <button type="button" onClick={() => setHerramienta(null)} className="cursor-pointer rounded-full p-0.5 hover:bg-white/70 dark:hover:bg-white/10" aria-label="Quitar acción">
                        <span className="material-symbols-outlined text-[15px]">close</span>
                      </button>
                    </span>
                  )}
                  {adjunto && (
                    <div className="flex max-w-full items-center gap-2 rounded-2xl border border-sky-100 bg-sky-50/70 py-1.5 pr-1.5 pl-1.5 dark:border-white/10 dark:bg-white/5">
                      {adjunto.preview ? <img src={adjunto.preview} alt="" className="h-9 w-9 rounded-lg object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-lg dark:bg-white/10">{adjunto.tipo === "pdf" ? "📕" : adjunto.tipo === "word" ? "📘" : adjunto.tipo === "texto" ? "📄" : "📎"}</span>}
                      <div className="min-w-0">
                        <div className="max-w-[180px] truncate text-[12px] font-bold text-slate-700 sm:max-w-[260px] dark:text-sky-50">{adjunto.file.name}</div>
                        <div className="text-[10.5px] font-semibold text-slate-400">{adjunto.listo ? pesoLegible(adjunto.file.size) : "Leyendo…"}</div>
                      </div>
                      {adjunto.listo && (SALIDAS[adjunto.tipo] || []).length > 0 && (
                        <div className="flex items-center gap-1 border-l border-sky-200/70 pl-2 dark:border-white/10">
                          <span className="hidden text-[10.5px] font-bold text-slate-400 sm:inline">Convertir:</span>
                          {SALIDAS[adjunto.tipo].map((f) => (
                            <button key={f} type="button" onClick={() => convertirYa(f)} disabled={ocupado} className="cursor-pointer rounded-full bg-white px-2 py-0.5 text-[10.5px] font-black text-sky-700 uppercase hover:bg-sky-100 disabled:opacity-40 dark:bg-white/10 dark:text-sky-100" title={`Convertir a ${f.toUpperCase()} ahora`}>
                              {f}
                            </button>
                          ))}
                        </div>
                      )}
                      <button type="button" onClick={() => setAdjunto(null)} className="cursor-pointer rounded-full p-1 text-slate-400 hover:bg-white hover:text-rose-500 dark:hover:bg-white/10" aria-label="Quitar archivo">
                        <span className="material-symbols-outlined text-[16px]">close</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
              <textarea
                ref={caja}
                value={texto}
                rows={1}
                onChange={(e) => setTexto(e.target.value)}
                onPaste={(e) => {
                  const f = Array.from(e.clipboardData?.files || [])[0];
                  if (f) (e.preventDefault(), adjuntar(f));
                }}
                onKeyDown={(e) => {
                  if (opcionesSlash.length) {
                    if (e.key === "ArrowDown") return e.preventDefault(), setSel((s) => (s + 1) % opcionesSlash.length);
                    if (e.key === "ArrowUp") return e.preventDefault(), setSel((s) => (s - 1 + opcionesSlash.length) % opcionesSlash.length);
                    if (e.key === "Enter" || e.key === "Tab") return e.preventDefault(), elegirComando(opcionesSlash[sel]);
                    if (e.key === "Escape") return setTexto("");
                  }
                  if (e.key === "Backspace" && !texto && herramienta) setHerramienta(null);
                  if (e.key === "Enter" && !e.shiftKey && !(e.nativeEvent as any).isComposing) {
                    e.preventDefault();
                    enviar(texto);
                  }
                }}
                placeholder={adjunto ? "¿Qué hago con el archivo? (resumen, apunte, preguntas, convertir…)" : herr ? `${herr.ayuda}…` : "Escríbele a Cinnabot…  (/ para acciones, @ para fuentes)"}
                className="block max-h-[220px] w-full resize-none bg-transparent !outline-none px-4 pt-3 pb-1 text-[14.5px] font-medium text-slate-800 outline-none placeholder:text-slate-400 dark:text-sky-50 dark:placeholder:text-sky-200/40"
              />
              <div className="flex items-center gap-1 px-2 pb-2">
                <input ref={fileInput} type="file" className="hidden" onChange={(e) => (adjuntar(e.target.files?.[0]), (e.target.value = ""))} accept="image/*,.pdf,.docx,.txt,.md,.csv" />
                <button type="button" onClick={() => fileInput.current?.click()} className="cursor-pointer rounded-full p-2 text-sky-600 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-white/5" title="Adjuntar foto, PDF o Word (también puedes arrastrar o pegar)">
                  <span className="material-symbols-outlined text-[21px]">attach_file</span>
                </button>
                <button type="button" onClick={() => escribir("/")} className="cursor-pointer rounded-full p-2 text-sky-600 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-white/5" title="Acciones de Cinnabot">
                  <span className="material-symbols-outlined text-[21px]">bolt</span>
                </button>
                <button type="button" onClick={dictar} className={`cursor-pointer rounded-full p-2 ${grabando === "si" ? "animate-pulse bg-rose-100 text-rose-600 dark:bg-rose-400/20 dark:text-rose-200" : "text-sky-600 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-white/5"}`} title={grabando === "si" ? "Terminar de dictar" : "Dictar con la voz"}>
                  <span className="material-symbols-outlined text-[21px]">{grabando === "transcribiendo" ? "hourglass_top" : grabando === "si" ? "stop_circle" : "mic"}</span>
                </button>
                <button type="button" onClick={() => setAFondo((x) => !x)} className={`cursor-pointer rounded-full p-2 sm:hidden ${aFondo ? "bg-violet-100 text-violet-700 dark:bg-violet-400/20 dark:text-violet-200" : "text-sky-600 dark:text-sky-300"}`} title="Pensar a fondo">
                  <span className="material-symbols-outlined text-[21px]">psychology</span>
                </button>
                <div className="flex-1" />
                {ocupado ? (
                  <button type="button" onClick={() => abortar.current?.abort()} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-slate-700 text-white hover:bg-slate-800 dark:bg-sky-100 dark:text-slate-800" title="Detener">
                    <span className="material-symbols-outlined text-[20px]">stop</span>
                  </button>
                ) : (
                  <button type="button" onClick={() => enviar(texto)} disabled={(!texto.trim() && !adjunto) || preparando} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-[#6a9fe3] to-[#38c6e8] text-white shadow-[0_6px_16px_-6px_rgba(56,140,220,0.8)] transition-transform hover:scale-105 disabled:cursor-default disabled:opacity-35 disabled:hover:scale-100" title="Enviar (Enter)">
                    <span className="material-symbols-outlined text-[20px]">arrow_upward</span>
                  </button>
                )}
              </div>
            </div>
            <div className="mt-1.5 hidden text-center text-[10.5px] font-semibold text-slate-400 sm:block dark:text-sky-200/35">Cinnabot puede equivocarse: confirma dosis y datos clínicos importantes en tus fuentes. 🩺</div>
          </div>
        </div>
      </section>

      {arrastrando && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-sky-100/60 dark:bg-sky-900/40">
          <div className="rounded-3xl border-2 border-dashed border-sky-400 bg-white/90 px-8 py-6 text-center dark:bg-[#12223a]/90">
            <div className="text-3xl">📎</div>
            <div className="mt-1 text-[14px] font-extrabold text-sky-700 dark:text-sky-100">Suelta el archivo aquí</div>
            <div className="text-[12px] font-semibold text-slate-500 dark:text-sky-200/60">Foto, PDF, Word o texto</div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ un mensaje ------------------------------ */
const Burbuja = React.memo(function Burbuja({
  m,
  ultimo,
  acc,
  refEl,
  onCopiar,
  onApuntes,
  onCuaderno,
  onPdf,
  onLeer,
  onRegenerar,
}: {
  m: Mensaje;
  ultimo: boolean;
  acc: AccionesTarjeta;
  refEl: (el: HTMLDivElement | null) => void;
  onCopiar: () => void;
  onApuntes: () => void;
  onCuaderno: () => void;
  onPdf: () => void;
  onLeer: () => void;
  onRegenerar: () => void;
}) {
  if (m.role === "user") {
    const adj = m.adjunto || (m.fileName ? { nombre: m.fileName, tipo: "", size: 0 } : null);
    const herr = m.herramienta ? POR_H.get(m.herramienta) : null;
    return (
      <div className="flex justify-end">
        <div className="flex max-w-[88%] flex-col items-end gap-1 sm:max-w-[70%]">
          {(adj || herr) && (
            <div className="flex flex-wrap justify-end gap-1">
              {herr && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10.5px] font-extrabold text-sky-700 dark:bg-white/10 dark:text-sky-200">{herr.icono} {herr.nombre}</span>}
              {adj && (
                <span className="inline-flex max-w-[260px] items-center gap-1 rounded-full border border-sky-100 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-sky-100">
                  📎 <span className="truncate">{adj.nombre}</span>
                  {adj.size ? <span className="text-slate-400">· {pesoLegible(adj.size)}</span> : null}
                </span>
              )}
            </div>
          )}
          <div className="rounded-[20px] rounded-tr-md bg-gradient-to-br from-[#6a9fe3] to-[#4f8ad6] px-4 py-2.5 text-[14px] leading-relaxed font-semibold whitespace-pre-wrap text-white shadow-[0_8px_20px_-12px_rgba(79,138,214,0.9)] dark:from-[#3e74c0] dark:to-[#2f5fa3]">{m.content}</div>
          <span className="pr-1 text-[10px] font-semibold text-slate-400">{m.timestamp}</span>
        </div>
      </div>
    );
  }
  // respuestas de la versión anterior (flashcards, quiz, imagen)
  const viejas: Tarjeta[] = [];
  if (m.flashcards?.length) viejas.push({ tipo: "flashcards", tema: "repaso", items: m.flashcards.map((f: any) => ({ f: f.question, a: f.answer, m: f.mnemonic })) });
  if (m.quiz?.length) viejas.push({ tipo: "banco", titulo: "Preguntas", n: m.quiz.length, preguntas: m.quiz.map((q: any) => ({ q: [q.vignette, q.question].filter(Boolean).join(" "), o: q.options || [], c: [q.correctAnswerIndex ?? q.correctIndex ?? 0], m: q.explanation })) });
  if (m.generatedImageUrl) viejas.push({ tipo: "imagen", url: m.generatedImageUrl, prompt: "Ilustración" });
  const tarjetas = [...(m.tarjetas || []), ...viejas];
  const prov = m.provider === "anthropic" ? "🧠 Haiku" : m.provider === "groq" ? "⚡ Groq" : m.provider === "gemini" ? "✨ Gemini" : m.provider ? `🤖 ${m.provider}` : "";
  return (
    <Hoja
      error={m.error}
      derecha={
        <span className="flex items-center gap-1.5">
          {m.thinkingMode && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-black text-violet-700 dark:bg-violet-400/15 dark:text-violet-200">🧠 a fondo</span>}
          <span className="text-[10.5px] font-semibold text-slate-400">
            {m.timestamp}
            {prov ? ` · ${prov}` : ""}
          </span>
        </span>
      }
      pie={
        m.content ? (
          <>
            <Accion icono="content_copy" titulo="Copiar" onClick={onCopiar} />
            <Accion icono="draw" titulo="Guardar en un cuaderno" onClick={onCuaderno} />
            <Accion icono="edit_note" titulo="Guardar en Apuntes Médicos" onClick={onApuntes} />
            <Accion icono="picture_as_pdf" titulo="Descargar en PDF" onClick={onPdf} />
            <Accion icono="volume_up" titulo="Leer en voz alta" onClick={onLeer} />
            {ultimo && <Accion icono="refresh" titulo="Responder de nuevo" onClick={onRegenerar} />}
          </>
        ) : undefined
      }
    >
      <div className="min-w-0">
        {m.pasos?.length ? <Pasos pasos={m.pasos} /> : null}
        {tarjetas.length > 0 && (
          <div className="mb-2 space-y-2">
            {tarjetas.map((t, i) => (
              <TarjetaChat key={i} t={t} acc={acc} />
            ))}
          </div>
        )}
        {m.content && (
          <div ref={refEl}>
            <MarkdownMensaje content={m.content} leccion />
          </div>
        )}
        {m.citations?.length ? <CitationChips citations={m.citations} searched={m.searched} /> : null}
      </div>
    </Hoja>
  );
});

/** La «hoja» de cada respuesta de Cinnabot: encabezado con su nombre, el contenido a todo el ancho y las acciones abajo. */
function Hoja({ children, derecha, pie, mood = "idle", error }: { children: React.ReactNode; derecha?: React.ReactNode; pie?: React.ReactNode; mood?: LogoMood; error?: boolean }) {
  return (
    <article className={`cb-hoja group ${error ? "cb-error" : ""}`}>
      <header className="flex items-center gap-2 border-b border-sky-100/80 px-3.5 py-2 sm:px-5 dark:border-white/5">
        <CinnabotAvatar size={26} mood={mood} />
        <span className="text-[13px] font-extrabold text-slate-800 dark:text-sky-50">Cinnabot</span>
        <span className="hidden rounded-full bg-gradient-to-r from-sky-100 to-cyan-50 px-2 py-0.5 text-[10px] font-black tracking-wide text-sky-700 sm:inline dark:from-sky-400/15 dark:to-cyan-300/10 dark:text-sky-200">PROFE DE MEDICINA</span>
        <span className="flex-1" />
        {derecha}
      </header>
      <div className="px-3.5 pt-3 pb-2 sm:px-6 sm:pt-4">{children}</div>
      {pie && <footer className="flex flex-wrap items-center gap-0.5 border-t border-sky-50 px-2 py-1 sm:px-4 dark:border-white/5">{pie}</footer>}
    </article>
  );
}

function Accion({ icono, titulo, onClick }: { icono: string; titulo: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} title={titulo} aria-label={titulo} className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-white/5 dark:hover:text-sky-300">
      <span className="material-symbols-outlined text-[17px]">{icono}</span>
    </button>
  );
}

export default AsistenteCinnabot;
