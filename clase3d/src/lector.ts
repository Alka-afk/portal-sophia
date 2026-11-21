/**
 * Lector guiado: el documento abierto y Cinnabot recorriéndolo. En cada paso se mueve al lado del párrafo, tabla o imagen,
 * lo resalta, lo señala con la mano y lo explica en voz (sabe qué hay y dónde está).
 * Le puedes preguntar o mandar («Cinnabot, explica esa imagen», «sigue», «para», «repite», «vuelve», «ve a la página 3», «resúmelo»).
 */
import { Escena } from "./escena";
import { Pizarra } from "./pizarra";
import { EXPRESIONES, type Expresion } from "./cara";
import { vozEnVivo, cortarFrases, type Vivo } from "./voz";
import { hayLocal } from "./cerebro";
import { ajustes } from "./ajustes";
import { escucharNombre } from "./escucha";
import { abrirArchivo, documentoPendiente, prepararSoltar } from "./archivos";
import { abrirDocumento, partes as partesDe, type Bloque, type Documento } from "./documentos";
import { DOC_PROMPT, armarPedidoDoc, limpiarGuion, type PasoDoc } from "../../src/shared/docPrompt";

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const esc = (t: string) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Guion = { resumen: string; pasos: PasoDoc[]; esquema?: any };

export async function iniciarLector() {
  document.documentElement.classList.add("modo-lector");
  document.body.innerHTML = `
<header class="l-barra">
  <span class="l-icono">📄</span>
  <div class="l-titulo"><b id="l-nombre">Abriendo…</b><small id="l-pag"></small></div>
  <div class="l-controles">
    <button id="l-play" class="l-prim">▶ Explícamelo</button>
    <button id="l-resumen">📝 Resumen</button>
    <button id="l-pausa" hidden>⏸ Pausa</button>
    <button id="l-ant" title="Paso anterior">⏮</button>
    <button id="l-sig" title="Paso siguiente">⏭</button>
  </div>
  <form id="l-f"><input id="l-i" placeholder="Pregúntale algo del documento…" autocomplete="off"><button aria-label="Preguntar">➤</button></form>
  <button id="l-oido" title="Escuchar «Cinnabot»">👂</button>
  <button id="l-otro" title="Abrir otro documento">📂</button>
  <button id="l-compa" title="Volver al compañero flotante">🫧</button>
</header>
<main id="l-hojas"></main>
<div id="escena" class="l-capa"></div>
<div id="l-globo" hidden><p id="l-globo-t"></p><div id="l-botones"></div></div>
<aside id="panel" class="l-panel" hidden><button id="panel-x" aria-label="Cerrar">✕</button><div id="panel-zoom"></div></aside>
<div id="soltar" hidden><div>📄 Suelta el documento y te lo explico</div></div>
<input id="i-archivo" type="file" accept=".pdf,.pptx,.docx,.png,.jpg,.jpeg,.webp,.txt,.md,.ppt,.doc" hidden>
<div id="l-cargando"><div class="l-spinner"></div><p id="l-cargando-t">Abriendo el documento…</p></div>`;

  const escena = new Escena($("#escena"), { flotante: true, pxPorUnidad: 76 });
  const pizarra = new Pizarra(escena.pizarraEl);
  $("#panel-zoom").appendChild(escena.pizarraEl);
  escena.pizarraEl.classList.add("pizarra-flotante");
  escena.ponerEnPx(innerWidth - 150, 260, true);

  let doc: Documento | null = null;
  let partes: Bloque[][] = [];
  const guiones = new Map<number, Promise<Guion>>();
  const resumenes: string[] = [];
  let estado: { modo: "quieto" | "explicando" | "pausado"; parte: number; paso: number } = { modo: "quieto", parte: 0, paso: 0 };
  let token = 0;
  let vivo: Vivo | null = null;
  let enfocado: Bloque | null = null;
  let esperandoSeguir = false;

  /* ---------------- globo de diálogo (sigue a Cinnabot) ---------------- */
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
      if (top < 64) top = p.y + p.alto * 0.9;
      const L = Math.max(8, Math.min(innerWidth - w - 8, p.x - w / 2));
      const T = Math.max(64, Math.min(innerHeight - h - 8, top));
      // solo se mueve cuando Cinnabot cambia de lugar (no con su flotar), así los botones se pueden tocar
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

  /* ---------------- moverse al bloque, resaltarlo y señalarlo ---------------- */
  const ubicarJunto = (b: Bloque) => {
    const r = b.el.getBoundingClientRect();
    const pag = (b.el.closest(".doc-pagina") as HTMLElement)?.getBoundingClientRect() || r;
    const y = Math.max(150, Math.min(innerHeight - 120, r.top + Math.min(r.height, 260) / 2));
    const derecha = innerWidth - pag.right;
    const izquierda = pag.left;
    let x: number;
    if (derecha > 230) x = Math.min(innerWidth - 115, pag.right + 125);
    else if (izquierda > 230) x = Math.max(115, pag.left - 125);
    else x = innerWidth - 120; // ventana angosta: se queda en el borde, encima de la hoja
    escena.ponerEnPx(x, y);
    // apunta al borde del bloque que le queda más cerca
    const px = x > r.right ? r.right : x < r.left ? r.left : r.left + r.width / 2;
    escena.apuntarPx(px, Math.max(r.top + 12, Math.min(r.bottom - 12, y)), 60);
  };
  const enfocar = async (b: Bloque) => {
    enfocado?.el.classList.remove("foco");
    enfocado = b;
    b.el.classList.add("foco");
    b.el.scrollIntoView({ behavior: "smooth", block: b.el.offsetHeight > innerHeight * 0.6 ? "start" : "center" });
    // espera a que la hoja termine de moverse para ubicarse bien al lado del bloque
    let antes = -1;
    for (let i = 0; i < 14; i++) {
      await espera(90);
      const y = b.el.getBoundingClientRect().top;
      if (Math.abs(y - antes) < 1) break;
      antes = y;
    }
    ubicarJunto(b);
    pintarPagina();
  };
  // si mueves la hoja, Cinnabot sigue al bloque que está explicando
  $("#l-hojas").addEventListener("scroll", () => enfocado && ubicarJunto(enfocado), { passive: true });
  window.addEventListener("resize", () => (enfocado ? ubicarJunto(enfocado) : escena.ponerEnPx(innerWidth - 150, 260, true)));

  const pintarPagina = () => {
    if (!doc) return;
    const hojas = $("#l-hojas").getBoundingClientRect();
    const actual = doc.paginas.findIndex((p) => p.getBoundingClientRect().bottom > hojas.top + hojas.height * 0.35);
    const n = doc.tipo === "pdf" || doc.tipo === "pptx" ? doc.paginas.length : partes.length;
    const i = enfocado && (escena.hablando || escena.pensando) ? enfocado.pagina : doc.tipo === "pdf" || doc.tipo === "pptx" ? actual + 1 : (enfocado?.pagina ?? 1);
    $("#l-pag").textContent = `${doc.tipo === "pptx" ? "Diapositiva" : doc.tipo === "pdf" ? "Página" : "Parte"} ${Math.max(1, i)} de ${n}`;
  };
  $("#l-hojas").addEventListener("scroll", pintarPagina, { passive: true });

  /* ---------------- hablar ---------------- */
  function callar() {
    vivo?.stop();
    vivo = null;
    escena.cara.boca = 0;
    escena.hablando = false;
  }
  async function hablar(texto: string, my: number, botones: [string, () => void][] = []) {
    callar();
    const v = vozEnVivo(
      (x) => (escena.cara.boca = x),
      (_d, _i, _t, frase) => my === token && decir(frase, botones),
      (h) => my === token && (escena.hablando = h),
    );
    vivo = v;
    const x = cortarFrases(texto + " ", false);
    for (const f of [...x.listas, x.resto]) if (f.trim()) v.push(f);
    v.close();
    await v.done;
  }

  /* ---------------- guiones (la IA arma qué decir en cada bloque) ---------------- */
  const paraIA = (bs: Bloque[]) => bs.map((b) => ({ id: b.id, tipo: b.tipo, texto: b.texto, pagina: b.pagina }));
  async function imagenesDe(bs: Bloque[], max = 4) {
    const out: { id: string; data: string }[] = [];
    for (const b of bs) {
      if (out.length >= max) break;
      if (b.tipo === "imagen" && b.imagen) {
        const d = await b.imagen().catch(() => null);
        if (d) out.push({ id: b.id, data: d });
      }
    }
    return out;
  }
  async function pedirGuion(body: any, bloques: Bloque[]): Promise<Guion> {
    try {
      const r = await fetch("/api/voice/documento", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `El portal respondió ${r.status}`);
      return j;
    } catch (e) {
      // sin portal: la IA de este PC (solo texto)
      if (ajustes.cerebro === "portal" || !(await hayLocal())) throw e;
      const res = await fetch("/local/ollama/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ model: ajustes.modeloLocal, stream: false, think: false, format: "json", options: { temperature: 0.4, num_ctx: 8192 }, messages: [{ role: "system", content: DOC_PROMPT }, { role: "user", content: armarPedidoDoc({ ...body, bloques: body.bloques }) }] }),
      });
      const j = await res.json();
      const g = limpiarGuion(JSON.parse(j.message?.content || "{}"), new Set(bloques.map((b) => b.id)));
      if (!g.pasos.length) throw e;
      return g;
    }
  }
  const nombrePag = (i: number) => (doc!.tipo === "pptx" ? `diapositiva ${i + 1} de ${partes.length}` : doc!.tipo === "pdf" ? `página ${i + 1} de ${partes.length}` : `parte ${i + 1} de ${partes.length}`);
  function guionDe(i: number): Promise<Guion> {
    if (!guiones.has(i)) {
      const bs = partes[i];
      const p = (async () => pedirGuion({ nombre: doc!.nombre, pagina: nombrePag(i), bloques: paraIA(bs), imagenes: await imagenesDe(bs), contexto: resumenes.slice(-4).join(" ") }, bs))();
      p.catch(() => guiones.delete(i)); // si falla, se puede volver a pedir
      guiones.set(i, p);
    }
    return guiones.get(i)!;
  }
  const bloque = (id: string) => doc!.bloques.find((b) => b.id === id);

  async function reproducir(paso: PasoDoc, my: number) {
    const b = bloque(paso.bloque);
    if (!b || my !== token) return;
    await enfocar(b);
    if (my !== token) return;
    if (paso.gesto && EXPRESIONES.includes(paso.gesto as Expresion)) expresar(paso.gesto as Expresion);
    else expresar("explica");
    if (b.tipo === "imagen" && Math.random() < 0.5) escena.saltar(1.8);
    await hablar(paso.decir, my);
  }

  /* ---------------- explicar todo, en orden ---------------- */
  function botonesExplicando(si: boolean) {
    $("#l-play").hidden = si;
    $("#l-pausa").hidden = !si;
  }
  async function explicarDesde(parte: number, paso = 0) {
    const my = ++token;
    estado = { modo: "explicando", parte, paso };
    esperandoSeguir = false;
    botonesExplicando(true);
    for (let p = parte; p < partes.length; p++) {
      estado.parte = p;
      let g: Guion;
      try {
        if (!(await Promise.race([guionDe(p).then(() => true), espera(250).then(() => false)]))) {
          escena.pensando = true;
          expresar("piensa");
          decir(`💭 Leyendo la ${nombrePag(p)}…`);
          await enfocar(partes[p][0]);
        }
        g = await guionDe(p);
      } catch (e: any) {
        if (my !== token) return;
        escena.pensando = false;
        expresar("preocupado", 3000);
        decir(`⚠️ ${e?.message || "No pude leer esta parte"}`, [["Reintentar", () => void explicarDesde(p, 0)]]);
        estado.modo = "pausado";
        botonesExplicando(false);
        return;
      }
      escena.pensando = false;
      if (my !== token) return;
      if (p + 1 < partes.length) guionDe(p + 1).catch(() => {}); // la siguiente se prepara mientras explica esta
      if (g.esquema) {
        $("#panel").hidden = false;
        pizarra.mostrarEsquema(g.esquema, false);
      }
      for (let s = p === parte ? paso : 0; s < g.pasos.length; s++) {
        if (my !== token) return;
        estado.paso = s;
        await reproducir(g.pasos[s], my);
      }
      if (g.resumen && !resumenes.includes(g.resumen)) resumenes.push(g.resumen);
    }
    if (my !== token) return;
    estado = { modo: "quieto", parte: 0, paso: 0 };
    botonesExplicando(false);
    escena.dejarDeApuntar();
    expresar("celebra", 2600);
    await hablar("¡Y eso es todo el documento! ¿Te quedó alguna duda? Pregúntame lo que quieras.", my);
    escucha.abrirVentana(10000);
  }
  function pausar(mensaje = "⏸ En pausa. Dime «sigue» o toca ▶ para continuar.") {
    token++;
    callar();
    escena.pensando = false;
    if (estado.modo === "explicando") estado.modo = "pausado";
    botonesExplicando(false);
    $("#l-play").textContent = estado.modo === "pausado" ? "▶ Seguir" : "▶ Explícamelo";
    decir(mensaje);
  }
  const seguir = () => (estado.modo === "pausado" ? explicarDesde(estado.parte, estado.paso) : explicarDesde(0, 0));
  async function moverPaso(d: number) {
    const g = await guionDe(estado.parte).catch(() => null);
    if (!g) return;
    let { parte, paso } = estado;
    paso += d;
    if (paso < 0 && parte > 0) {
      parte--;
      paso = Math.max(0, ((await guionDe(parte).catch(() => null))?.pasos.length || 1) - 1);
    } else if (paso >= g.pasos.length) {
      parte = Math.min(partes.length - 1, parte + 1);
      paso = 0;
    }
    void explicarDesde(parte, Math.max(0, paso));
  }

  /* ---------------- preguntas y órdenes ---------------- */
  async function pedido(texto: string) {
    const t = texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
    const venia = estado.modo === "explicando" || esperandoSeguir;
    if (/^(sigue|sigamos|continua|continuemos|dale|ya|ok|si|siguiente|adelante)\b/.test(t) && (estado.modo === "pausado" || esperandoSeguir)) return void seguir();
    if (/^(para|pausa|detente|espera|alto|callate|silencio)\b/.test(t)) return pausar();
    if (/^(repite|repitelo|otra vez|de nuevo)\b/.test(t)) return void explicarDesde(estado.parte, estado.paso);
    if (/^(vuelve|atras|anterior|regresa)\b/.test(t)) return void moverPaso(-1);
    if (/^(salta|siguiente paso|avanza)\b/.test(t)) return void moverPaso(1);
    const pg = /(pagina|diapositiva|lamina|slide)\s+(\d+)/.exec(t);
    if (pg && /^(ve|anda|vamos|explica|explicame|muestrame|abre|lee)\b|^(pagina|diapositiva)/.test(t)) {
      const n = Math.max(1, Math.min(partes.length, Number(pg[2]))) - 1;
      return void explicarDesde(n, 0);
    }
    if (/^(resume|resumelo|resumen|hazme un resumen)/.test(t)) texto = "Hazme un resumen corto de todo el documento, señalando las partes clave.";
    // una pregunta: la IA busca en el documento qué bloques sirven y Cinnabot va a ellos
    const vuelta = { ...estado };
    pausar("");
    const my = ++token;
    escena.pensando = true;
    expresar("piensa");
    decir(`💭 «${texto}»`);
    try {
      const actual = enfocado?.pagina ?? partes[estado.parte]?.[0]?.pagina ?? 1;
      const cerca = doc!.bloques.filter((b) => Math.abs(b.pagina - actual) <= 2 || b.tipo === "titulo");
      const resto = doc!.bloques.filter((b) => !cerca.includes(b));
      const bloques = [...cerca, ...resto].slice(0, 120);
      const quiereImagen = /imagen|figura|foto|grafico|dibujo|diagrama|esquema|tabla|eso|esa|este|esta/.test(t);
      const imgs = await imagenesDe([...(enfocado?.tipo === "imagen" ? [enfocado] : []), ...bloques.filter((b) => b.pagina === actual), ...(quiereImagen ? bloques : [])].filter((b, i, a) => a.indexOf(b) === i), 4);
      const g = await pedirGuion(
        { nombre: doc!.nombre, pagina: `Sophia está mirando la ${nombrePag(Math.max(0, partes.findIndex((p) => p[0]?.pagina === actual)))}${enfocado ? ` (lo último que señalaste es ${enfocado.id})` : ""}`, pedido: texto, bloques: paraIA(bloques), imagenes: imgs, contexto: resumenes.slice(-6).join(" ") },
        bloques,
      );
      escena.pensando = false;
      if (my !== token) return;
      if (g.esquema) {
        $("#panel").hidden = false;
        pizarra.mostrarEsquema(g.esquema, false);
      }
      for (const p of g.pasos) {
        if (my !== token) return;
        await reproducir(p, my);
      }
      if (my !== token) return;
      escucha.abrirVentana(10000);
      if (venia) {
        estado = { ...vuelta, modo: "pausado" };
        esperandoSeguir = true;
        $("#l-play").textContent = "▶ Seguir";
        const bs: [string, () => void][] = [
          ["▶ Sí, sigue", () => void seguir()],
          ["Otra pregunta", () => $<HTMLInputElement>("#l-i").focus()],
        ];
        decir("¿Sigo con la explicación?", bs);
        await hablar("¿Sigo con la explicación?", my, bs);
      }
    } catch (e: any) {
      if (my !== token) return;
      escena.pensando = false;
      expresar("preocupado", 3000);
      decir(`⚠️ ${e?.message || "No pude responder eso"}`);
    }
  }

  /* ---------------- controles ---------------- */
  $("#l-play").onclick = () => void seguir();
  $("#l-pausa").onclick = () => pausar();
  $("#l-resumen").onclick = () => void pedido("resumen");
  $("#l-ant").onclick = () => void moverPaso(-1);
  $("#l-sig").onclick = () => void moverPaso(1);
  $<HTMLFormElement>("#l-f").onsubmit = (e) => {
    e.preventDefault();
    const t = $<HTMLInputElement>("#l-i").value.trim();
    $<HTMLInputElement>("#l-i").value = "";
    if (t) void pedido(t);
  };
  $("#panel-x").onclick = () => ($("#panel").hidden = true);
  $("#l-compa").onclick = () => {
    const e = (window as any).escritorio;
    if (e?.lectorACompanero) e.lectorACompanero();
  };
  $("#l-otro").onclick = () => $<HTMLInputElement>("#i-archivo").click();
  $<HTMLInputElement>("#i-archivo").onchange = (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) abrirArchivo(f, (m) => decir(m));
  };
  prepararSoltar($("#soltar"), (f) => abrirArchivo(f, (m) => decir(m)));
  // tocar a Cinnabot: pausa (si explica) o te escucha
  window.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("button, input, a, #l-globo")) return;
    if (!escena.tocaCinnabot(e.clientX, e.clientY)) return;
    if (estado.modo === "explicando" || escena.hablando) pausar();
    else {
      escena.hacer("saludar", 1.4);
      escena.saltar(2.4);
      decir("¿Sí? Pregúntame lo que quieras del documento 👂");
      escucha.abrirVentana(9000);
    }
  });
  window.addEventListener("keydown", (e) => {
    if ((e.target as HTMLElement).closest("input")) return;
    if (e.code === "Space") (e.preventDefault(), estado.modo === "explicando" ? pausar() : void seguir());
    if (e.key === "ArrowRight") void moverPaso(1);
    if (e.key === "ArrowLeft") void moverPaso(-1);
  });

  /* ---------------- escucha con su nombre ---------------- */
  const escucha = escucharNombre({
    onPedido: (t) => void pedido(t),
    onNombreSolo: () => {
      pausar("¿Sí? 👂");
      escena.hacer("saludar", 1.2);
      expresar("feliz", 1500);
      escucha.abrirVentana(9000);
    },
    ocupado: () => escena.hablando,
  });
  const pintarOido = () => ($("#l-oido").textContent = escucha.encendida ? "👂" : "🔇");
  escucha.encender().then(pintarOido);
  $("#l-oido").onclick = async () => {
    if (escucha.encendida) escucha.apagar();
    else await escucha.encender();
    pintarOido();
  };

  /* ---------------- abrir el documento ---------------- */
  async function cargar() {
    token++;
    callar();
    guiones.clear();
    resumenes.length = 0;
    estado = { modo: "quieto", parte: 0, paso: 0 };
    enfocado = null;
    $("#l-cargando").hidden = false;
    const d = await documentoPendiente();
    if (!d) {
      $("#l-cargando").hidden = true;
      $("#l-nombre").textContent = "Sin documento";
      decir("Arrástrame un PDF, PPTX, DOCX o una imagen y te lo explico 📄", [["📂 Elegir archivo", () => $<HTMLInputElement>("#i-archivo").click()]]);
      return;
    }
    $("#l-nombre").textContent = d.nombre;
    document.title = `Cinnabot · ${d.nombre}`;
    try {
      doc = await abrirDocumento(d.nombre, d.bytes, $("#l-hojas"), (m) => ($("#l-cargando-t").textContent = m));
      partes = partesDe(doc);
    } catch (e: any) {
      $("#l-cargando").hidden = true;
      expresar("preocupado", 4000);
      decir(`⚠️ ${e?.message || "No pude abrir ese archivo"}`, [["📂 Abrir otro", () => $<HTMLInputElement>("#i-archivo").click()]]);
      return;
    }
    $("#l-cargando").hidden = true;
    pintarPagina();
    if (!doc.bloques.length) {
      decir("Abrí el documento, pero no encontré texto ni imágenes que pueda leer 😕");
      return;
    }
    // ya empieza a preparar la primera parte mientras saluda
    guionDe(0).catch(() => {});
    escena.hacer("saludar", 2.2);
    escena.saltar(3);
    expresar("feliz", 2500);
    const n = partes.length;
    const que = doc.tipo === "pptx" ? `${n} diapositiva${n > 1 ? "s" : ""}` : doc.tipo === "pdf" ? `${n} página${n > 1 ? "s" : ""}` : "el documento";
    const hola = `¡Listo! Abrí «${doc.nombre.replace(/\.[a-z0-9]+$/i, "")}», ${que}. ¿Te lo explico entero o quieres que vea algo en particular?`;
    decir(hola, [
      ["▶ Explícamelo", () => void explicarDesde(0, 0)],
      ["📝 Un resumen", () => void pedido("resumen")],
    ]);
    const my = token;
    await hablar(hola, my, [
      ["▶ Explícamelo", () => void explicarDesde(0, 0)],
      ["📝 Un resumen", () => void pedido("resumen")],
    ]);
    if (my === token) escucha.abrirVentana(12000);
  }
  (window as any).escritorio?.onDocumentoNuevo?.(() => void cargar());
  (window as any).__lector = { escena, pedido, explicarDesde, get doc() { return doc; } }; // para pruebas
  await cargar();
}

