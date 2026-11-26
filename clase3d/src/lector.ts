/**
 * Lector con Cinnabot: uno o varios documentos (cada uno en su pestaña) y Cinnabot que los entiende.
 *  1. Apenas los abre, los LEE COMPLETOS y RAZONA (qué es cada uno, temas, conceptos, cómo se conectan) — /api/voice/docs "analizar".
 *  2. Te los EXPLICA (página por página; si es un banco de preguntas, razona cada pregunta y te lleva a la teoría del otro documento),
 *     o PREPARA UNA CLASE con ellos (secciones en orden pedagógico, con esquemas, imágenes, palabras clave, movimientos y preguntas).
 *  3. Le hablas cuando quieras: si no está hablando, te escucha sin decir su nombre; mientras explica, lo interrumpes con «Cinnabot».
 * En cada paso se va al bloque (aunque esté en otro documento), lo resalta, lo señala y lo explica; la pizarra de la derecha se
 * dibuja al ritmo de la voz.
 */
import { Escena } from "./escena";
import { Pizarra } from "./pizarra";
import { EXPRESIONES, type Expresion } from "./cara";
import { vozEnVivo, cortarFrases, type Vivo } from "./voz";
import { hayLocal } from "./cerebro";
import { ajustes, guardarAjustes } from "./ajustes";
import { montarPanelVoz } from "./vozPanel";
import { escucharNombre } from "./escucha";
import { abrirArchivos, documentosPendientes, prepararSoltar, ACEPTA_INPUT } from "./archivos";
import { elegirCuaderno, elegirDocumentos } from "./origen";
import { abrirDocumento, partes as partesDe, type Bloque, type Documento } from "./documentos";
import { ANALIZAR_PROMPT, PASOS_PROMPT, limpiarMapa, limpiarPasos, pedidoPasos, referenciaDocs, type Mapa, type Paso } from "../../src/shared/docsPrompts";

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const esc = (t: string) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
const ICONO: Record<string, string> = { banco: "🧾", apunte: "📘", diapositivas: "🖥️", guia: "🧭", paper: "🔬", libro: "📚", caso: "🩺", otro: "📄" };

type Unidad = { key: string; body: any; titulo: string; intro?: () => Promise<void> };
type Plan = { tipo: "explicar"; doc: string; i: number; paso: number } | { tipo: "clase"; i: number; paso: number };

export async function iniciarLector() {
  document.documentElement.classList.add("modo-lector");
  document.body.innerHTML = `
<header class="l-barra">
  <span class="l-icono">🤖</span>
  <div class="l-titulo"><b id="l-nombre">Cinnabot lee contigo</b><small id="l-pag"></small></div>
  <div class="l-controles">
    <button id="l-clase" class="l-prim" title="Cinnabot prepara una clase con tus documentos">🎓 Hazme una clase</button>
    <button id="l-play" title="Explicar el documento abierto, en orden">▶ Explícamelo</button>
    <button id="l-pausa" hidden>⏸ Pausa</button>
    <button id="l-ant" title="Paso anterior">⏮</button>
    <button id="l-sig" title="Paso siguiente">⏭</button>
  </div>
  <form id="l-f"><input id="l-i" placeholder="Pregúntale o respóndele…" autocomplete="off"><button aria-label="Enviar">➤</button></form>
  <button id="l-oido" class="l-oido" title="Micrófono">🎙️ …</button>
  <button id="l-apunte" title="Cinnabot escribe un apunte de lo que vieron y lo guarda en un cuaderno">💾</button>
  <button id="l-voz" title="Elegir la voz de Cinnabot">⚙️</button>
  <button id="l-mini" title="Seguir en una miniventana flotante (en segundo plano), con Cinnabot sosteniendo lo que explica">📌</button>
  <button id="l-compa" title="Volver al compañero flotante">🫧</button>
  <div class="l-ventana" id="l-ventana" hidden><button id="l-w-min" title="Minimizar">—</button><button id="l-w-max" title="Maximizar">▢</button><button id="l-w-x" title="Cerrar el lector">✕</button></div>
</header>
<div id="l-mbar"><span class="l-micono">🤖</span><b id="l-mtit">Cinnabot</b><button id="l-m-play" title="Seguir / pausa">⏸</button><button id="l-m-sig" title="Siguiente">⏭</button><button id="l-m-vista" title="Ver la página entera">📄</button><button id="l-m-tecla" title="Escribirle">⌨️</button><button id="l-m-grande" title="Volver a la ventana grande">⤢</button><button id="l-m-x" title="Cerrar">✕</button></div>
<form id="l-mf" hidden><input id="l-mi" placeholder="Pregúntale…" autocomplete="off"></form>
<nav id="l-tabs" aria-label="Documentos"><button id="l-mas" title="Agregar documentos">＋ Agregar</button></nav>
<main id="l-hojas"></main>
<aside id="l-pizarra" hidden><button id="l-pz-x" aria-label="Cerrar pizarra">✕</button><div id="l-pz-zoom"></div></aside>
<div id="escena" class="l-capa"></div>
<div id="l-claves"></div>
<div id="l-globo" hidden><p id="l-globo-t"></p><div id="l-botones"></div></div>
<div id="l-ajustes" hidden><div class="l-aj-cab"><b>🔊 Voz de Cinnabot</b><button id="l-aj-x" aria-label="Cerrar">✕</button></div><div id="vp-lector"></div><label class="l-vel">Velocidad <input id="l-vel" type="range" min="0.8" max="1.4" step="0.05"><span id="l-vel-n"></span></label></div>
<div id="soltar" hidden><div>📄 Suelta tus documentos (puedes soltar varios)</div></div>
<input id="i-archivo" type="file" multiple hidden>
<div id="l-cargando"><div class="l-spinner"></div><p id="l-cargando-t">Abriendo…</p></div>`;
  $<HTMLInputElement>("#i-archivo").accept = ACEPTA_INPUT;

  const escena = new Escena($("#escena"), { flotante: true, pxPorUnidad: 74 });
  const pizarra = new Pizarra(escena.pizarraEl);
  $("#l-pz-zoom").appendChild(escena.pizarraEl);
  escena.pizarraEl.classList.add("pizarra-flotante");
  escena.ponerEnPx(innerWidth - 150, 260, true);

  const docs: Documento[] = [];
  const bloques = new Map<string, Bloque>();
  const scrollDe = new Map<string, number>();
  let activo = "";
  let mapa: Mapa | null = null;
  let analisis: Promise<Mapa | null> | null = null;
  let intencionClase = false;
  let plan: Plan | null = null;
  let reproduciendo = false;
  let token = 0;
  let vivo: Vivo | null = null;
  let enfocado: Bloque | null = null;
  let resolverRespuesta: ((t: string) => void) | null = null;
  const cache = new Map<string, Promise<Paso[]>>();
  const hechos: string[] = []; // de qué ya habló (contexto para no repetir)
  const diario: { role: "user" | "assistant"; content: string }[] = []; // todo lo de la clase, para el apunte
  const anotar = (role: "user" | "assistant", content: string) => {
    const c = content.trim();
    if (c && diario[diario.length - 1]?.content !== c) diario.push({ role, content: c.slice(0, 1500) });
  };

  /* ======================= globo, estado, pizarra ======================= */
  const decir = (t: string, botones: [string, () => void][] = []) => {
    $("#l-globo-t").textContent = t;
    const bs = $("#l-botones");
    bs.innerHTML = "";
    for (const [txt, fn] of botones) {
      const b = document.createElement("button");
      b.textContent = txt;
      b.onclick = fn;
      bs.appendChild(b);
    }
    $("#l-globo").hidden = !t && !botones.length;
  };
  const seguirGlobo = () => {
    const g = $("#l-globo");
    if (!g.hidden) {
      const p = escena.enPantalla;
      const w = g.offsetWidth;
      const h = g.offsetHeight;
      let top = p.y - p.alto - h - 4;
      if (top < 110) top = p.y + p.alto * 0.9;
      const L = Math.max(8, Math.min(innerWidth - w - 8, p.x - w / 2));
      const T = Math.max(110, Math.min(innerHeight - h - 8, top));
      if (Math.abs(L - (parseFloat(g.style.left) || 0)) > 24 || Math.abs(T - (parseFloat(g.style.top) || 0)) > 24) {
        g.style.left = `${L}px`;
        g.style.top = `${T}px`;
      }
    }
    requestAnimationFrame(seguirGlobo);
  };
  seguirGlobo();
  const expresar = (e: Expresion, ms = 0) => {
    escena.expresar(e);
    if (ms) setTimeout(() => escena.expresar(escena.hablando ? "explica" : "neutral"), ms);
  };
  const mover = (m?: string) => {
    if (m === "saltar") escena.saltar(3);
    else if (m === "girar") escena.girar();
    else if (m === "acercarse") escena.acercarse(2.4);
    else if (m === "aplaudir") escena.hacer("aplaudir", 1.6);
    else if (m === "pensar") escena.hacer("pensar", 2);
    else if (m === "abrir") escena.hacer("abrir", 1.6);
    else if (m === "preguntar") escena.hacer("preguntar", 2.2);
    else if (m === "celebrar") escena.expresar("celebra");
  };
  // la pizarra de la derecha (esquemas, imágenes, el plan de la clase)
  const ajustarPizarra = () => {
    const pz = $("#l-pizarra");
    const k = pz.clientWidth / 1500;
    $("#l-pz-zoom").style.transform = `scale(${k})`;
    if (k > 0) escena.pizarraEl.style.height = `${Math.round(pz.clientHeight / k)}px`; // la pizarra llena todo el panel
    pizarra.ajustar();
    ajustarHojas();
  };
  /** Las hojas se achican para caber en el espacio libre (con la pizarra abierta queda menos). */
  const ajustarHojas = () => {
    if (mini) return void encuadrar(enfocado);
    const h = $("#l-hojas");
    const cs = getComputedStyle(h);
    const libre = h.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 32;
    const z = Math.max(0.45, Math.min(1, libre / 920));
    document.querySelectorAll<HTMLElement>(".l-doc").forEach((d) => (d.style.zoom = String(z)));
  };
  /* ---------- 📌 miniventana: Cinnabot sostiene una tarjeta con lo que explica (recorte del bloque o la página) ---------- */
  let mini = false;
  let vistaPagina = false; // false = acerca el párrafo/imagen; true = la página entera
  let encuadreId = 0;
  async function encuadrar(b: Bloque | null) {
    if (!mini) return;
    const my = ++encuadreId;
    const h = $("#l-hojas");
    const docEl = (b?.el.closest(".l-doc") as HTMLElement) || document.querySelector<HTMLElement>(".l-doc:not([hidden])");
    if (!docEl) return;
    const pag = (b?.el.closest(".doc-pagina") as HTMLElement) || docEl.querySelector<HTMLElement>(".doc-pagina");
    if (!pag) return;
    const cw = h.clientWidth;
    const ch = h.clientHeight;
    docEl.style.zoom = "1";
    const pr = pag.getBoundingClientRect();
    const br = b?.el.getBoundingClientRect();
    const ajustePagina = Math.min(cw / pr.width, ch / pr.height) * 0.94;
    let z = ajustePagina;
    if (!vistaPagina && br && br.width > 4) z = Math.min(2.4, (cw * 0.9) / br.width, (ch * 0.86) / Math.max(br.height, 40));
    z = Math.max(0.12, Math.max(z, ajustePagina * (vistaPagina ? 1 : 0.9)));
    docEl.style.zoom = String(z);
    await new Promise((r) => requestAnimationFrame(r));
    if (my !== encuadreId) return;
    const obj = (vistaPagina || !b ? pag : b.el).getBoundingClientRect();
    const hr = h.getBoundingClientRect();
    // si el bloque es más alto que la tarjeta, se ve su comienzo
    const dy = obj.height > ch * 0.92 ? obj.top - hr.top - ch * 0.04 : obj.top + obj.height / 2 - (hr.top + ch / 2);
    h.scrollTo({ top: h.scrollTop + dy, left: h.scrollLeft + (obj.left + obj.width / 2 - (hr.left + cw / 2)), behavior: "auto" });
    $("#l-hojas").classList.remove("l-cambia");
    void h.offsetWidth;
    $("#l-hojas").classList.add("l-cambia");
  }
  /** En la mini, Cinnabot queda abajo a la derecha "sosteniendo" la tarjeta y señala lo que explica. */
  const sostener = () => {
    if (!mini) return;
    const c = ($("#l-pizarra").hidden ? $("#l-hojas") : $("#l-pizarra")).getBoundingClientRect();
    const r = !$("#l-pizarra").hidden || !enfocado ? null : enfocado.el.getBoundingClientRect();
    escena.apuntarPx(r ? Math.min(c.right - 10, Math.max(c.left + 10, r.left + r.width / 2)) : c.right - 40, r ? Math.min(c.bottom - 10, Math.max(c.top + 10, r.top + r.height / 2)) : c.bottom - 30, 600);
  };
  const ponerMini = (si: boolean) => {
    mini = si;
    document.body.classList.toggle("mini", si);
    escena.escala(si ? 52 : 74);
    $("#l-mf").hidden = true;
    document.querySelectorAll<HTMLElement>(".l-doc").forEach((d) => (d.style.zoom = ""));
    $("#l-claves").innerHTML = "";
    setTimeout(() => {
      ajustarPizarra();
      if (si) {
        escena.ponerEnPx(0, 0, true);
        void encuadrar(enfocado).then(sostener);
      } else {
        ajustarHojas();
        if (enfocado) void enfocar(enfocado);
        else escena.ponerEnPx(innerWidth - 150, 300, true);
      }
    }, 260);
  };
  // en la mini, se ubica siempre en su esquina (las demás partes del lector piden otros lugares)
  const ponerEnPxGrande = escena.ponerEnPx.bind(escena);
  escena.ponerEnPx = ((x: number, y: number, ...r: any[]) => (mini ? ponerEnPxGrande(innerWidth - 74, innerHeight - 70, ...r) : ponerEnPxGrande(x, y, ...r))) as typeof escena.ponerEnPx;
  const abrirPizarra = (si: boolean) => {
    $("#l-pizarra").hidden = !si;
    document.body.classList.toggle("con-pizarra", si);
    ajustarPizarra();
    if (mini) sostener();
    else if (enfocado) ubicarJunto(enfocado);
  };
  $("#l-pz-x").onclick = () => abrirPizarra(false);
  window.addEventListener("resize", () => {
    ajustarPizarra();
    if (mini) {
      escena.ponerEnPx(0, 0, true);
      void encuadrar(enfocado).then(sostener);
    } else if (enfocado) ubicarJunto(enfocado);
  });

  /* ======================= documentos y pestañas ======================= */
  const docDe = (id: string) => docs.find((d) => d.id === id);
  const pintarTabs = () => {
    const nav = $("#l-tabs");
    nav.querySelectorAll(".l-tab").forEach((x) => x.remove());
    for (const d of docs) {
      const info = mapa?.documentos.find((x) => x.id === d.id);
      const b = document.createElement("button");
      b.className = `l-tab${d.id === activo ? " activa" : ""}`;
      b.dataset.doc = d.id;
      b.title = info?.resumen || d.nombre;
      b.innerHTML = `<span>${ICONO[info?.tipo || ""] || "📄"}</span>${esc(d.nombre.replace(/\.[a-z0-9]+$/i, ""))}${info?.tipo ? `<small>${esc(info.tipo)}</small>` : ""}`;
      b.onclick = () => verDoc(d.id);
      nav.insertBefore(b, $("#l-mas"));
    }
  };
  /** Muestra ese documento (su pestaña). Con `animado`, Cinnabot salta para "cambiarse" de documento. */
  const verDoc = (id: string, animado = false) => {
    if (!docDe(id) || id === activo) return;
    if (activo) scrollDe.set(activo, $("#l-hojas").scrollTop);
    activo = id;
    document.querySelectorAll<HTMLElement>(".l-doc").forEach((c) => (c.hidden = c.dataset.doc !== id));
    $("#l-hojas").scrollTop = scrollDe.get(id) || 0;
    pintarTabs();
    pintarPagina();
    if (animado) {
      escena.saltar(3.2);
      const t = document.querySelector<HTMLElement>(`.l-tab[data-doc="${id}"]`);
      t?.classList.remove("salta");
      void t?.offsetWidth;
      t?.classList.add("salta");
    }
  };
  const pintarPagina = () => {
    const d = docDe(activo);
    if (!d || reproduciendo) return;
    const hojas = $("#l-hojas").getBoundingClientRect();
    const actual = d.paginas.findIndex((p) => p.getBoundingClientRect().bottom > hojas.top + hojas.height * 0.35);
    const que = d.tipo === "pptx" ? "Diapositiva" : d.tipo === "pdf" ? "Página" : "Parte";
    $("#l-pag").textContent = `${d.nombre} · ${d.tipo === "pdf" || d.tipo === "pptx" ? `${que} ${Math.max(1, actual + 1)} de ${d.paginas.length}` : `${partesDe(d).length} parte(s)`}`;
  };
  $("#l-hojas").addEventListener(
    "scroll",
    () => {
      pintarPagina();
      if (enfocado && enfocado.doc === activo) ubicarJunto(enfocado);
    },
    { passive: true },
  );

  async function cargarPendientes() {
    const pend = await documentosPendientes();
    if (!pend.length) {
      if (!docs.length) {
        $("#l-cargando").hidden = true;
        decir("Pásame tus documentos (PDF, PowerPoint, Word o imágenes; puedes varios) y los leo contigo 📚", [["💻 Desde el dispositivo", () => $<HTMLInputElement>("#i-archivo").click()], ["📚 De mi biblioteca", () => void agregarDocs("📚 ¿Qué documentos de tu biblioteca usamos?", "biblioteca")]]);
      }
      return;
    }
    if (pend.some((p) => p.intencion === "clase")) intencionClase = true;
    $("#l-cargando").hidden = false;
    let primero = "";
    for (const p of pend) {
      const id = `d${docs.length + 1}`;
      const cont = document.createElement("section");
      cont.className = "l-doc";
      cont.dataset.doc = id;
      cont.hidden = true;
      $("#l-hojas").appendChild(cont);
      $("#l-cargando-t").textContent = `Abriendo «${p.nombre}»…`;
      try {
        const d = await abrirDocumento(p.nombre, p.bytes, cont, (m) => ($("#l-cargando-t").textContent = `«${p.nombre}»: ${m}`), id);
        if (!d.bloques.length) throw new Error(`En «${p.nombre}» no encontré texto ni imágenes que pueda leer.`);
        docs.push(d);
        d.bloques.forEach((b) => bloques.set(b.id, b));
        primero ||= id;
      } catch (e: any) {
        cont.remove();
        decir(`⚠️ ${e?.message || `No pude abrir «${p.nombre}»`}`);
        expresar("preocupado", 3000);
      }
    }
    $("#l-cargando").hidden = true;
    if (!primero) return;
    ajustarHojas();
    verDoc(primero);
    pintarTabs();
    document.title = `Cinnabot · ${docs.map((d) => d.nombre).join(" + ")}`;
    $("#l-nombre").textContent = docs.length === 1 ? docs[0].nombre : `${docs.length} documentos`;
    cache.clear();
    void analizar();
  }

  /* ======================= la IA (portal; si no, la de este PC) ======================= */
  const paraIA = () => docs.map((d) => ({ id: d.id, nombre: d.nombre, tipo: d.tipo, bloques: d.bloques.map((b) => ({ id: b.id, tipo: b.tipo, texto: b.texto, pagina: b.pagina })) }));
  async function imagenesDe(bs: Bloque[], max = 4) {
    const out: { id: string; data: string }[] = [];
    for (const b of bs) {
      if (out.length >= max) break;
      if (b?.tipo === "imagen" && b.imagen) {
        const d = await b.imagen().catch(() => null);
        if (d) out.push({ id: b.id, data: d });
      }
    }
    return out;
  }
  async function ia(body: any, onFase?: (f: string) => void): Promise<any> {
    try {
      const res = await fetch("/api/voice/docs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ documentos: paraIA(), ...body }) });
      if (!res.ok || !/ndjson/.test(res.headers.get("content-type") || "")) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || (res.status === 404 ? "El portal todavía no tiene esta función (falta hacer merge)." : `El portal respondió ${res.status}`));
      }
      const rd = res.body!.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const l = buf.slice(0, i).trim();
          buf = buf.slice(i + 1);
          if (!l) continue;
          const o = JSON.parse(l);
          if (o.error) throw new Error(o.error);
          if (o.fase) onFase?.(o.fase);
          if (o.done) return o;
        }
      }
      throw new Error("Se cortó la respuesta del portal");
    } catch (e) {
      if (ajustes.cerebro === "portal" || !(await hayLocal())) throw e;
      return iaLocal(body);
    }
  }
  /** Sin portal: la IA de este PC (Ollama), solo con texto y con los documentos recortados. */
  async function iaLocal(body: any) {
    const ds = paraIA();
    const ids = new Set(ds.flatMap((d) => d.bloques.map((b) => b.id)));
    const analizarlo = body.modo === "analizar";
    const res = await fetch("/local/ollama/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: ajustes.modeloLocal,
        stream: false,
        think: false,
        format: "json",
        options: { temperature: 0.4, num_ctx: 16384 },
        messages: [
          { role: "system", content: analizarlo ? ANALIZAR_PROMPT : PASOS_PROMPT },
          { role: "user", content: `${referenciaDocs(ds as any, 22000)}\n\n${analizarlo ? "Analiza estos documentos." : pedidoPasos(body)}` },
        ],
      }),
    });
    const j = await res.json();
    const r = JSON.parse(j.message?.content || "{}");
    return analizarlo ? { mapa: limpiarMapa(r, ids, ds as any) } : { pasos: limpiarPasos(r, ids) };
  }

  /* ======================= 1. leer y razonar (el mapa) ======================= */
  const opcionesInicio = (): [string, () => void][] => {
    const d = docDe(activo);
    const banco = mapa?.documentos.find((x) => x.id === activo)?.tipo === "banco";
    return [
      ["🎓 Hazme una clase", () => void empezarClase()],
      [banco ? "🧾 Resolvamos el banco" : `▶ Explícame «${(d?.nombre || "").replace(/\.[a-z0-9]+$/i, "").slice(0, 28)}»`, () => empezarExplicar()],
      ["📝 Resumen", () => void pedido("Hazme un resumen corto de todo, llevándome a las partes clave.")],
    ];
  };
  function analizar(): Promise<Mapa | null> {
    const my = ++token;
    callar();
    plan = null;
    botonesReproduciendo(false);
    escena.pensando = true;
    expresar("piensa");
    decir(docs.length > 1 ? `📖 Estoy leyendo tus ${docs.length} documentos completos…` : "📖 Estoy leyendo tu documento completo…");
    // mientras lee, "recorre" las hojas con la mirada
    let vistazo = 0;
    const leer = setInterval(() => {
      const d = docDe(activo);
      if (!d || my !== token) return;
      const b = d.bloques[(vistazo += 3) % d.bloques.length];
      if (mini) return void encuadrar(b).then(() => escena.apuntarPx(innerWidth / 2, innerHeight * 0.35, 1.2));
      const r = b.el.getBoundingClientRect();
      if (r.bottom > 80 && r.top < innerHeight) {
        escena.ponerEnPx(Math.min(innerWidth - 120, r.right + 110), Math.max(170, Math.min(innerHeight - 140, r.top + 40)));
        escena.apuntarPx(r.right, r.top + 20, 1.2);
      }
    }, 1500);
    const p = (async () => {
      try {
        const r = await ia({ modo: "analizar", imagenes: await imagenesDe(docs.flatMap((d) => d.bloques), 8) }, (f) => {
          if (my === token && f === "razonando") decir("🤔 Ya los leí. Ahora estoy pensando cómo se conectan y qué es lo importante…");
        });
        return (r.mapa as Mapa) || null;
      } finally {
        clearInterval(leer);
      }
    })();
    analisis = p;
    p.then(async (m) => {
      if (my !== token) return;
      mapa = m;
      escena.pensando = false;
      pintarTabs();
      if (!m) return;
      const banco = m.documentos.find((x) => x.tipo === "banco");
      if (banco) verDoc(banco.id); // el banco de preguntas al frente
      $("#l-nombre").textContent = m.tema;
      escena.dejarDeApuntar();
      escena.ponerEnPx(innerWidth - 150, 300);
      expresar("feliz", 2500);
      escena.saltar(3);
      if (intencionClase) {
        intencionClase = false;
        await hablar(m.saludo || `¡Listo! Ya entendí tus documentos de ${m.tema}. Te preparé una clase.`, my);
        if (my === token) void empezarClase();
        return;
      }
      const opciones = opcionesInicio();
      await hablar(m.saludo || `¡Listo! Ya entendí tus documentos de ${m.tema}. ¿Qué hacemos?`, my, opciones);
      if (my === token) {
        decir("¿Qué hacemos?", opciones);
        escucha.abrirVentana(15000);
      }
    }).catch((e: any) => {
      if (my !== token) return;
      escena.pensando = false;
      expresar("preocupado", 3000);
      decir(`⚠️ ${e?.message || "No pude leer los documentos"}`, [["🔄 Reintentar", () => void analizar()]]);
    });
    return p.catch(() => null);
  }

  /* ======================= moverse, resaltar, señalar ======================= */
  const limiteDerecho = () => ($("#l-pizarra").hidden ? innerWidth : $("#l-pizarra").getBoundingClientRect().left);
  function ubicarJunto(b: Bloque) {
    if (mini) return sostener();
    const r = b.el.getBoundingClientRect();
    const pag = (b.el.closest(".doc-pagina") as HTMLElement)?.getBoundingClientRect() || r;
    const y = Math.max(170, Math.min(innerHeight - 120, r.top + Math.min(r.height, 260) / 2));
    const der = limiteDerecho();
    let x: number;
    if (der - pag.right > 220) x = Math.min(der - 110, pag.right + 120);
    else if (pag.left > 220) x = Math.max(110, pag.left - 120);
    else x = der - 115;
    escena.ponerEnPx(x, y);
    const px = x > r.right ? r.right : x < r.left ? r.left : r.left + r.width / 2;
    escena.apuntarPx(px, Math.max(r.top + 12, Math.min(r.bottom - 12, y)), 60);
  }
  const irAPizarra = () => {
    if (mini) {
      enfocado?.el.classList.remove("foco");
      enfocado = null;
      return sostener();
    }
    const pz = $("#l-pizarra").getBoundingClientRect();
    enfocado?.el.classList.remove("foco");
    enfocado = null;
    escena.ponerEnPx(Math.max(110, pz.left - 105), innerHeight * 0.5);
    escena.apuntarPx(pz.left + 60, innerHeight * 0.45, 60);
  };
  async function enfocar(b: Bloque) {
    enfocado?.el.classList.remove("foco");
    if (b.doc && b.doc !== activo) {
      verDoc(b.doc, true);
      await espera(350);
    }
    enfocado = b;
    b.el.classList.add("foco");
    if (mini) {
      if (!$("#l-pizarra").hidden) abrirPizarra(false); // en la mini la tarjeta muestra una cosa a la vez
      await encuadrar(b);
      return sostener();
    }
    b.el.scrollIntoView({ behavior: "smooth", block: b.el.offsetHeight > innerHeight * 0.6 ? "start" : "center" });
    let antes = -1;
    for (let i = 0; i < 14; i++) {
      await espera(90);
      const y = b.el.getBoundingClientRect().top;
      if (Math.abs(y - antes) < 1) break;
      antes = y;
    }
    ubicarJunto(b);
  }
  /** Palabras clave que "saltan" como stickers junto al bloque (o junto a Cinnabot). */
  function stickers(claves: string[]) {
    const capa = $("#l-claves");
    capa.innerHTML = "";
    const ref = enfocado?.el.getBoundingClientRect();
    const p = escena.enPantalla;
    claves.forEach((c, i) => {
      const s = document.createElement("span");
      s.className = "sticker";
      s.textContent = c;
      const x = ref ? Math.min(limiteDerecho() - 230, ref.right - 60 + i * 18) : p.x - 160;
      const y = ref ? Math.max(118, ref.top - 34 + i * 40) : Math.max(118, p.y - p.alto - 60 - i * 40);
      s.style.left = `${Math.max(8, x)}px`;
      s.style.top = `${y}px`;
      s.style.setProperty("--r", `${(i % 2 ? 1 : -1) * (3 + i * 2)}deg`);
      s.style.animationDelay = `${0.25 + i * 0.35}s`;
      capa.appendChild(s);
    });
  }

  /* ======================= hablar ======================= */
  function callar() {
    vivo?.stop();
    vivo = null;
    escena.cara.boca = 0;
    escena.hablando = false;
  }
  async function hablar(texto: string, my: number, botones: [string, () => void][] = [], onParte?: (dicho: string, i: number, total: number, frase: string) => void) {
    callar();
    const v = vozEnVivo(
      (x) => (escena.cara.boca = x),
      (dicho, i, total, frase) => {
        if (my !== token) return;
        decir(frase, botones);
        escucha.registrarDicho(frase);
        onParte?.(dicho, i, total, frase);
      },
      (h) => my === token && (escena.hablando = h),
    );
    vivo = v;
    const x = cortarFrases(texto + " ", false);
    for (const f of [...x.listas, x.resto]) if (f.trim()) v.push(f);
    v.close();
    await v.done;
  }

  /* ======================= un paso ======================= */
  async function reproducir(paso: Paso, my: number) {
    const b = paso.bloque ? bloques.get(paso.bloque) : undefined;
    // lo visual primero: la pizarra (esquema/imagen) y el bloque
    if (paso.esquema) {
      abrirPizarra(true);
      pizarra.mostrarEsquema(paso.esquema, true);
    } else if (paso.imagen) {
      abrirPizarra(true);
      pizarra.limpiar();
      void pizarra.mostrarImagen(paso.imagen);
    }
    if (b) await enfocar(b);
    else if (paso.esquema || paso.imagen) irAPizarra();
    if (my !== token) return;
    expresar(paso.gesto && EXPRESIONES.includes(paso.gesto as Expresion) ? (paso.gesto as Expresion) : "explica");
    mover(paso.mov);
    if (paso.claves?.length) stickers(paso.claves);
    await hablar(paso.decir, my, [], (dicho, i, total, frase) => {
      if (!paso.esquema) return;
      const antes = pizarra.piezaFoco;
      pizarra.sincronizar(dicho, i, total, frase);
      // si nombra una pieza nueva del esquema y no está en un bloque, la señala en la pizarra
      if (pizarra.piezaFoco >= 0 && pizarra.piezaFoco !== antes && !b) escena.apuntarPx($("#l-pizarra").getBoundingClientRect().left + 80, innerHeight * 0.45, 1.5);
    });
    if (paso.esquema) pizarra.completar();
    $("#l-claves").querySelectorAll(".sticker").forEach((s) => s.classList.add("chao"));
    hechos.push(paso.decir.slice(0, 90));
    anotar("assistant", paso.decir);
    if (my !== token) return;
    if (paso.pregunta) await preguntarle(paso.pregunta, my);
  }

  /** Cinnabot le hace una pregunta a Sophia y espera su respuesta (por voz o escrita); después la evalúa. */
  async function preguntarle(q: { texto: string; respuesta: string }, my: number) {
    expresar("feliz");
    escena.hacer("preguntar", 2.4);
    escena.acercarse(2.4);
    const bs: [string, () => void][] = [
      ["🤷 No sé", () => resolverRespuesta?.("no sé")],
      ["⏭ Saltar", () => resolverRespuesta?.("")],
    ];
    decir(`❓ ${q.texto}`, bs);
    anotar("assistant", `Pregunta para Sophia: ${q.texto} (respuesta esperada: ${q.respuesta})`);
    escucha.abrirVentana(30000);
    $<HTMLInputElement>("#l-i").placeholder = "Escribe tu respuesta…";
    const resp = await Promise.race([new Promise<string>((r) => (resolverRespuesta = r)), espera(45000).then(() => "")]);
    resolverRespuesta = null;
    $<HTMLInputElement>("#l-i").placeholder = "Pregúntale o respóndele…";
    if (my !== token) return;
    anotar("user", resp ? `Mi respuesta: ${resp}` : "(no respondí esa pregunta)");
    if (!resp) return void (await hablar("¡Te la dejo de tarea! Sigamos.", my));
    escena.pensando = true;
    expresar("piensa");
    decir(`💭 «${resp}»`);
    try {
      const r = await ia({ modo: "evaluar", pedido: `Pregunta: ${q.texto}\nRespuesta esperada: ${q.respuesta}\nSophia respondió: ${resp}`, mapa });
      escena.pensando = false;
      for (const p of (r.pasos as Paso[]).map((x) => ({ ...x, pregunta: undefined }))) {
        if (my !== token) return;
        await reproducir(p, my);
      }
    } catch {
      escena.pensando = false;
      await hablar(`La respuesta era: ${q.respuesta}.`, my);
    }
  }

  /* ======================= reproducir un plan (explicar o clase) ======================= */
  function botonesReproduciendo(si: boolean) {
    reproduciendo = si;
    $("#l-pausa").hidden = !si;
    $("#l-play").hidden = si;
    $("#l-clase").hidden = si;
  }
  function unidad(p: Plan, i: number): Unidad | null {
    if (p.tipo === "explicar") {
      const d = docDe(p.doc);
      const partes = d ? partesDe(d) : [];
      if (!d || i >= partes.length) return null;
      const bs = partes[i];
      const que = d.tipo === "pptx" ? "diapositiva" : d.tipo === "pdf" ? "página" : "parte";
      return { key: `explicar:${d.id}:${i}`, titulo: `${que} ${i + 1} de ${partes.length}`, body: { modo: "explicar", foco: bs.map((b) => b.id), _imgs: bs } };
    }
    const secs = mapa?.clase.secciones || [];
    if (i >= secs.length) return null;
    const s = secs[i];
    return {
      key: `clase:${i}`,
      titulo: s.titulo,
      body: { modo: "seccion", seccion: { ...s, numero: i + 1, de: secs.length, siguiente: secs[i + 1]?.titulo || "" }, _imgs: s.bloques.map((x) => bloques.get(x)!).filter(Boolean) },
      intro: async () => {
        abrirPizarra(true);
        pizarra.seccion(i + 1, secs.length, s.titulo, s.objetivo);
        irAPizarra();
        escena.girar();
        expresar("feliz", 1800);
      },
    };
  }
  function pasosDe(u: Unidad): Promise<Paso[]> {
    if (!cache.has(u.key)) {
      const p = (async () => {
        const { _imgs, ...body } = u.body;
        const r = await ia({ ...body, mapa, contexto: hechos.slice(-8).join(" · "), imagenes: await imagenesDe(_imgs || [], 5) });
        return r.pasos as Paso[];
      })();
      p.catch(() => cache.delete(u.key));
      cache.set(u.key, p);
    }
    return cache.get(u.key)!;
  }
  async function correr() {
    const my = ++token;
    callar();
    botonesReproduciendo(true);
    while (plan && my === token) {
      const u = unidad(plan, plan.i);
      if (!u) break;
      const sig = unidad(plan, plan.i + 1);
      let pasos: Paso[];
      try {
        if (plan.paso === 0 && u.intro) await u.intro();
        const listo = await Promise.race([pasosDe(u).then(() => true), espera(300).then(() => false)]);
        if (!listo) {
          escena.pensando = true;
          expresar("piensa");
          decir(`🤔 Pensando cómo explicarte ${plan.tipo === "clase" ? `«${u.titulo}»` : `la ${u.titulo}`}…`);
        }
        pasos = await pasosDe(u);
        escena.pensando = false;
      } catch (e: any) {
        if (my !== token) return;
        escena.pensando = false;
        expresar("preocupado", 3000);
        botonesReproduciendo(false);
        decir(`⚠️ ${e?.message || "No pude preparar esta parte"}`, [["🔄 Reintentar", () => void correr()]]);
        return;
      }
      if (my !== token || !plan) return;
      if (sig) pasosDe(sig).catch(() => {}); // la siguiente se prepara mientras explica esta
      $("#l-pag").textContent = `${plan.tipo === "clase" ? `🎓 ${mapa?.clase.titulo || "Clase"} · ` : ""}${u.titulo}`;
      anotar("assistant", `### ${plan.tipo === "clase" ? u.titulo : `${docDe(plan.doc)?.nombre || "Documento"} — ${u.titulo}`}`);
      for (; plan && plan.paso < pasos.length; plan.paso++) {
        if (my !== token) return;
        await reproducir(pasos[plan.paso], my);
      }
      if (!plan || my !== token) return;
      plan.i++;
      plan.paso = 0;
    }
    if (my !== token) return;
    const eraClase = plan?.tipo === "clase";
    plan = null;
    botonesReproduciendo(false);
    escena.dejarDeApuntar();
    enfocado?.el.classList.remove("foco");
    expresar("celebra", 2600);
    if (eraClase && mapa) {
      abrirPizarra(true);
      pizarra.plan(mapa.clase.titulo, mapa.clase.secciones.map((s) => s.titulo), mapa.clase.secciones.length);
      irAPizarra();
    }
    await hablar(eraClase ? "¡Terminamos la clase! Lo hiciste increíble. ¿Te quedó alguna duda? Pregúntame lo que quieras." : "¡Y eso es todo! ¿Te quedó alguna duda? Pregúntame lo que quieras.", my);
    escucha.abrirVentana(12000);
  }
  async function empezarClase() {
    if (!mapa) {
      decir("💭 Primero termino de leer tus documentos y después parto con la clase…");
      intencionClase = true;
      if (!analisis) void analizar();
      return;
    }
    if (!mapa.clase.secciones.length) return decir("No logré armar secciones con estos documentos 😕 Pídeme que te los explique.", opcionesInicio());
    const my = ++token;
    plan = { tipo: "clase", i: 0, paso: 0 };
    pasosDe(unidad(plan, 0)!).catch(() => {}); // ya la empieza a preparar
    botonesReproduciendo(true);
    abrirPizarra(true);
    pizarra.plan(mapa.clase.titulo, mapa.clase.secciones.map((s) => s.titulo));
    irAPizarra();
    expresar("feliz");
    escena.hacer("abrir", 2);
    escena.saltar(3);
    await hablar(`¡Vamos! Hoy: ${mapa.clase.titulo}. Lo vemos en ${mapa.clase.secciones.length} partes: ${mapa.clase.secciones.map((s) => s.titulo).join(", ")}.`, my);
    if (my === token) void correr();
  }
  function empezarExplicar(doc = activo, desde = 0) {
    plan = { tipo: "explicar", doc, i: desde, paso: 0 };
    void correr();
  }
  function pausar(msg = "⏸ En pausa. Dime «sigue» o toca ▶.") {
    token++;
    callar();
    escena.pensando = false;
    botonesReproduciendo(false);
    $("#l-play").textContent = plan ? "▶ Seguir" : "▶ Explícamelo";
    decir(msg, plan && msg ? [["▶ Seguir", () => void correr()]] : []);
  }
  const seguir = () => (plan ? void correr() : empezarExplicar());
  function moverPaso(d: number) {
    if (!plan) return;
    plan.paso = Math.max(0, plan.paso + d);
    void correr();
  }

  /* ======================= lo que dice o escribe Sophia ======================= */
  async function pedido(texto: string) {
    if (resolverRespuesta) return resolverRespuesta(texto); // estaba respondiendo una pregunta de Cinnabot
    const t = sinTildes(texto);
    if (/^(sigue|sigamos|continua|continuemos|dale|si|siguiente|adelante)\b/.test(t) && plan && !reproduciendo) return void correr();
    if (/^(para|pausa|detente|espera|alto|callate|silencio)\b/.test(t)) return pausar();
    if (/^(repite|repitelo|otra vez|de nuevo)\b/.test(t) && plan) return void correr();
    if (/^(vuelve|atras|anterior|regresa)\b/.test(t)) return moverPaso(-1);
    if (/^(salta|siguiente paso|avanza)\b/.test(t)) return moverPaso(1);
    if (/(hazme|haz|dame|prepara|preparame|quiero|hagamos) (una )?clase/.test(t)) return void empezarClase();
    if (/^(explicame|explica|resolvamos|resuelve|revisemos)( el| la| este| esta| las)? ?(banco|documento|apunte|pdf|preguntas|todo)/.test(t)) return empezarExplicar();
    const pg = /(pagina|diapositiva|lamina|slide)\s+(\d+)/.exec(t);
    if (pg && /^(ve|anda|vamos|explica|explicame|muestrame|abre|lee)\b|^(pagina|diapositiva)/.test(t)) {
      const d = docDe(activo);
      if (d) return empezarExplicar(d.id, Math.max(0, Math.min(partesDe(d).length - 1, Number(pg[2]) - 1)));
    }
    // una pregunta: Cinnabot razona con los documentos y va a lo que la responde
    const habiaPlan = !!plan;
    pausar("");
    const my = ++token;
    escena.pensando = true;
    expresar("piensa");
    decir(`💭 «${texto}»`);
    anotar("user", texto);
    try {
      const cerca = [enfocado, ...(docDe(activo)?.bloques.filter((b) => b.tipo === "imagen" && enfocado && Math.abs(b.pagina - enfocado.pagina) <= 1) || [])].filter(Boolean) as Bloque[];
      const r = await ia({ modo: "pedido", pedido: `${texto}${enfocado ? ` (Sophia está mirando ${enfocado.id}, en «${docDe(enfocado.doc || activo)?.nombre}»)` : ""}`, mapa, contexto: hechos.slice(-8).join(" · "), imagenes: await imagenesDe(cerca, 4) });
      escena.pensando = false;
      for (const p of r.pasos as Paso[]) {
        if (my !== token) return;
        await reproducir(p, my);
      }
      if (my !== token) return;
      escucha.abrirVentana(12000);
      if (habiaPlan) {
        const q = plan?.tipo === "clase" ? "¿Sigo con la clase?" : "¿Sigo con la explicación?";
        const bs: [string, () => void][] = [["▶ Sí, sigue", () => void correr()], ["Otra pregunta", () => $<HTMLInputElement>("#l-i").focus()]];
        await hablar(q, my, bs);
        if (my === token) decir(q, bs);
      }
    } catch (e: any) {
      if (my !== token) return;
      escena.pensando = false;
      expresar("preocupado", 3000);
      decir(`⚠️ ${e?.message || "No pude responder eso"}`);
    }
  }

  /* ======================= controles ======================= */
  $("#l-clase").onclick = () => void empezarClase();
  $("#l-play").onclick = () => seguir();
  $("#l-pausa").onclick = () => pausar();
  $("#l-ant").onclick = () => moverPaso(-1);
  $("#l-sig").onclick = () => moverPaso(1);
  $<HTMLFormElement>("#l-f").onsubmit = (e) => {
    e.preventDefault();
    const t = $<HTMLInputElement>("#l-i").value.trim();
    $<HTMLInputElement>("#l-i").value = "";
    if (t) void pedido(t);
  };
  $("#l-compa").onclick = () => (window as any).escritorio?.lectorACompanero?.();
  if (!(window as any).escritorio) $("#l-compa").hidden = true;
  const escr = (window as any).escritorio;
  if (escr?.lectorMini) {
    $("#l-ventana").hidden = false;
    document.body.classList.add("sin-marco");
    $("#l-w-min").onclick = () => escr.ventana?.("min");
    $("#l-w-max").onclick = () => escr.ventana?.("max");
    $("#l-w-x").onclick = () => escr.ventana?.("cerrar");
    $("#l-mini").onclick = () => escr.lectorMini(true);
    $("#l-m-grande").onclick = () => escr.lectorMini(false);
    $("#l-m-x").onclick = () => escr.ventana?.("cerrar");
    escr.onMini?.((si: boolean) => ponerMini(si));
    if (new URLSearchParams(location.search).has("mini")) ponerMini(true);
  } else {
    $("#l-mini").hidden = true;
    $("#l-mbar").hidden = true;
  }
  const pintarMiniPlay = () => ($("#l-m-play").textContent = reproduciendo ? "⏸" : "▶");
  setInterval(() => {
    if (!mini) return;
    pintarMiniPlay();
    $("#l-mtit").textContent = $("#l-pag").textContent || $("#l-nombre").textContent || "Cinnabot";
  }, 500);
  $("#l-m-play").onclick = () => (reproduciendo ? pausar() : seguir());
  $("#l-m-sig").onclick = () => moverPaso(1);
  $("#l-m-vista").onclick = () => {
    vistaPagina = !vistaPagina;
    $("#l-m-vista").textContent = vistaPagina ? "🔍" : "📄";
    $("#l-m-vista").title = vistaPagina ? "Acercar a lo que explica" : "Ver la página entera";
    void encuadrar(enfocado).then(sostener);
  };
  $("#l-m-tecla").onclick = () => {
    $("#l-mf").hidden = !$("#l-mf").hidden;
    if (!$("#l-mf").hidden) $<HTMLInputElement>("#l-mi").focus();
  };
  $<HTMLFormElement>("#l-mf").onsubmit = (e) => {
    e.preventDefault();
    const t = $<HTMLInputElement>("#l-mi").value.trim();
    $<HTMLInputElement>("#l-mi").value = "";
    $("#l-mf").hidden = true;
    if (t) void pedido(t);
  };
  const agregarDocs = async (titulo = "➕ ¿Qué documentos agrego?", directo?: "biblioteca") => {
    const fs = await elegirDocumentos(titulo, directo);
    if (fs.length) abrirArchivos(fs, (m) => decir(m), docs.length ? "leer" : intencionBiblio, true);
    intencionBiblio = "leer";
  };
  let intencionBiblio: "leer" | "clase" = "leer";
  $("#l-mas").onclick = () => void agregarDocs();

  /* ---------- voz de Cinnabot (la misma lista que en el programa; se guarda para todas las ventanas) ---------- */
  const panelVoz = montarPanelVoz($("#vp-lector"), (frase) => {
    pausar("");
    const my = ++token;
    void hablar(frase, my);
  });
  const vel = $<HTMLInputElement>("#l-vel");
  const pintarVel = () => {
    vel.value = String(ajustes.velocidad || 1);
    $("#l-vel-n").textContent = `${Number(vel.value).toFixed(2)}×`;
  };
  vel.oninput = () => {
    guardarAjustes({ velocidad: Number(vel.value) });
    pintarVel();
  };
  $("#l-voz").onclick = () => {
    $("#l-ajustes").hidden = !$("#l-ajustes").hidden;
    panelVoz.pintar();
    pintarVel();
  };
  $("#l-aj-x").onclick = () => ($("#l-ajustes").hidden = true);

  /* ---------- 💾 apunte de la clase ---------- */
  $("#l-apunte").onclick = async () => {
    if (diario.filter((d) => d.role === "assistant" && !d.content.startsWith("###")).length < 2)
      return decir("Primero veamos algo juntos (▶ Explícamelo o 🎓 Hazme una clase) y después escribo el apunte 📝");
    const nombres = docs.map((d) => d.nombre);
    const tema = mapa?.clase?.titulo || mapa?.tema || nombres[0] || "Clase con documentos";
    await elegirCuaderno("💾 Crear apunte de la clase", `Cinnabot ordena todo lo que vieron sobre «${tema}» (explicaciones, preguntas y tus respuestas) y lo guarda en el cuaderno que elijas.`, async (cuaderno) => {
      const r = await fetch("/api/voice/guardar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ turns: diario.slice(-120), topic: tema, cuaderno, origen: "🎓 Clase con documentos", documentos: nombres }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No se pudo guardar");
      expresar("celebra", 2600);
      escena.hacer?.("celebrar", 2);
      return `✅ Guardado «${j.apunte?.titulo || tema}» en ${j.cuaderno || "tu cuaderno"}`;
    });
  };
  // el compañero flotante pidió la biblioteca (📚): se abre aquí, que hay espacio
  const pedidoBiblio = () => {
    try {
      const j = JSON.parse(localStorage.getItem("cinna-biblioteca") || "null");
      if (!j || Date.now() - j.t > 20000) return;
      localStorage.removeItem("cinna-biblioteca");
      void agregarDocs("📚 ¿Qué documentos de tu biblioteca usamos?", "biblioteca");
    } catch {}
  };
  window.addEventListener("storage", (e) => e.key === "cinna-biblioteca" && e.newValue && pedidoBiblio());
  setTimeout(pedidoBiblio, 300);
  $<HTMLInputElement>("#i-archivo").onchange = (e) => {
    const fs = [...((e.target as HTMLInputElement).files || [])];
    (e.target as HTMLInputElement).value = "";
    if (fs.length) abrirArchivos(fs, (m) => decir(m), "leer", true);
  };
  prepararSoltar($("#soltar"), (fs) => abrirArchivos(fs, (m) => decir(m), "leer", true));
  window.addEventListener("docs-nuevos", () => void cargarPendientes());
  (window as any).escritorio?.onDocumentoNuevo?.(() => void cargarPendientes());
  window.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("button, input, a, #l-globo, #l-pizarra")) return;
    if (!escena.tocaCinnabot(e.clientX, e.clientY)) return;
    if (reproduciendo || escena.hablando) pausar();
    else {
      escena.hacer("saludar", 1.4);
      escena.saltar(2.4);
      decir("¿Sí? Te escucho 👂", mapa ? opcionesInicio() : []);
      escucha.abrirVentana(12000);
    }
  });
  window.addEventListener("keydown", (e) => {
    if ((e.target as HTMLElement).closest("input")) return;
    if (e.code === "Space") (e.preventDefault(), reproduciendo ? pausar() : seguir());
    if (e.key === "ArrowRight") moverPaso(1);
    if (e.key === "ArrowLeft") moverPaso(-1);
  });

  /* ======================= micrófono ======================= */
  let estadoMic: "oyendo" | "transcribiendo" | "" = "";
  const pintarOido = () => {
    const b = $("#l-oido");
    b.classList.toggle("apagado", !escucha.encendida);
    b.classList.toggle("oye", estadoMic === "oyendo");
    b.textContent = !escucha.encendida
      ? "🔇 Micrófono apagado"
      : estadoMic === "oyendo"
        ? "🗣️ Te oigo…"
        : estadoMic === "transcribiendo"
          ? "✍️ Entendiendo…"
          : reproduciendo || escena.hablando
            ? "🎙️ Di «Cinnabot» para interrumpir"
            : "🎙️ Te escucho: háblame";
  };
  const escucha = escucharNombre({
    onPedido: (t) => void pedido(t),
    onNombreSolo: () => {
      if (resolverRespuesta) return;
      pausar("¿Sí? 👂");
      escena.hacer("saludar", 1.2);
      expresar("feliz", 1500);
      escucha.abrirVentana(12000);
    },
    onEstado: (s) => ((estadoMic = s), pintarOido()),
    ocupado: () => escena.hablando || reproduciendo,
    libre: () => !escena.hablando && !reproduciendo,
  });
  setInterval(pintarOido, 700);
  escucha.encender().then((ok) => {
    pintarOido();
    if (!ok) decir("No pude usar el micrófono 😕 Revisa que el programa tenga permiso (Configuración de Windows → Privacidad → Micrófono). Mientras, escríbeme arriba.");
  });
  $("#l-oido").onclick = async () => {
    if (escucha.encendida) escucha.apagar();
    else await escucha.encender();
    pintarOido();
  };

  (window as any).__lector = {
    escena,
    pedido,
    empezarClase,
    empezarExplicar,
    get docs() {
      return docs;
    },
    get mapa() {
      return mapa;
    },
  }; // para pruebas
  await cargarPendientes();
}
