/**
 * Cinnabot compañero: una miniventana transparente, siempre encima, en una esquina de la pantalla.
 * Vive solo (se mueve, salta, saluda), te escucha y responde cuando lo nombras («Cinnabot, …»),
 * y cuando ayuda hace aparecer esquemas o imágenes flotando a su lado. Si le sueltas un documento, lo abre y te lo explica.
 * Se arrastra tomándolo con el mouse.
 */
import { Escena } from "./escena";
import { Pizarra } from "./pizarra";
import { EXPRESIONES, type Expresion } from "./cara";
import { vozEnVivo, cortarFrases, esMarca, sinMarcas, type Vivo } from "./voz";
import { preguntar, type Msg } from "./cerebro";
import { escucharNombre } from "./escucha";
import { abrirArchivos, prepararSoltar, ACEPTA_INPUT, type Intencion } from "./archivos";

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const BASE_W = 320; // el área de Cinnabot (abajo a la derecha de la ventana)
const BASE_H = 330;
const PANEL_W = 600;

export function iniciarCompanero() {
  document.documentElement.classList.add("modo-companero");
  document.body.innerHTML = `
<div id="escena"></div>
<div id="globo" hidden><p id="globo-t"></p><form id="f-c" hidden><input id="i-c" placeholder="Escríbele…" autocomplete="off"></form></div>
<aside id="panel" hidden><button id="panel-x" aria-label="Cerrar">✕</button><div id="panel-zoom"></div></aside>
<nav id="menu" aria-label="Opciones de Cinnabot">
  <button id="m-oido" title="Escuchar «Cinnabot» (encendido)">👂</button>
  <button id="m-teclado" title="Escribirle">⌨️</button>
  <button id="m-doc" title="Abrir documentos (te los explica)">📄</button>
  <button id="m-clase" title="Subir documentos y hacer clase">🎓</button>
  <button id="m-biblio" title="Elegir documentos de tu biblioteca">📚</button>
  <button id="m-casa" title="Volver al programa">🏠</button>
  <button id="m-salir" title="Cerrar Cinnabot">✕</button>
</nav>
<input id="i-archivo" type="file" multiple hidden>`;
  const esc = (window as any).escritorio;
  const escena = new Escena($("#escena"), { flotante: true, pxPorUnidad: 92 });
  const pizarra = new Pizarra(escena.pizarraEl);
  $("#panel-zoom").appendChild(escena.pizarraEl);
  escena.pizarraEl.classList.add("pizarra-flotante");

  let turnos: Msg[] = [];
  let vivo: Vivo | null = null;
  let corte: AbortController | null = null;
  let turnoId = 0;
  let ocultarGlobo = 0;
  let ocultarPanel = 0;

  /* ---------------- tamaño de la ventana según lo que se muestra ---------------- */
  const acomodar = () => {
    const globo = !$("#globo").hidden;
    const panel = !$("#panel").hidden;
    const W = BASE_W + (panel ? PANEL_W + 10 : 0);
    const H = Math.max(BASE_H + (globo ? $("#globo").offsetHeight + 12 : 0), panel ? 450 : 0);
    esc?.tamVentana?.(W, H);
  };
  const ubicar = () => escena.ponerEnPx(innerWidth - BASE_W / 2, innerHeight - BASE_H / 2 + 6, true);
  window.addEventListener("resize", ubicar);
  ubicar();

  const decir = (t: string, ms = 0) => {
    clearTimeout(ocultarGlobo);
    $("#globo-t").textContent = t;
    $("#globo").hidden = !t && $("#f-c").hidden;
    acomodar();
    if (ms) ocultarGlobo = window.setTimeout(() => decir(""), ms);
  };
  const expresar = (e: Expresion, ms = 0) => {
    escena.expresar(e);
    if (ms) setTimeout(() => escena.expresar(escena.hablando ? "explica" : "neutral"), ms);
  };
  const mostrarPanel = (si: boolean) => {
    clearTimeout(ocultarPanel);
    $("#panel").hidden = !si;
    if (!si) pizarra.limpiar();
    acomodar();
  };
  $("#panel-x").onclick = () => mostrarPanel(false);

  /* ---------------- conversar ---------------- */
  function callar() {
    vivo?.stop();
    vivo = null;
    corte?.abort();
    corte = null;
    escena.cara.boca = 0;
    escena.hablando = false;
    escena.pensando = false;
  }
  async function responder(texto: string) {
    callar();
    const my = ++turnoId;
    turnos.push({ role: "user", content: texto });
    escena.pensando = true;
    expresar("piensa");
    decir("💭 …");
    corte = new AbortController();
    let todo = "";
    let resto = "";
    let primera = true;
    const v = vozEnVivo(
      (x) => (escena.cara.boca = x),
      (_d, i, _t, frase) => {
        if (my !== turnoId) return;
        decir(frase);
        escucha.registrarDicho(frase);
        // un gesto por frase
        if (/\?\s*$/.test(frase)) escena.hacer("preguntar", 2);
        else if (/!\s*$/.test(frase)) escena.hacer("abrir", 1.5), escena.saltar(2.2);
        else if (i % 2 === 0) escena.hacer("explicar", 2);
        if (!$("#panel").hidden) pizarra.sincronizar(_d, i, _t + 2, frase);
      },
      (h) => {
        if (my !== turnoId) return;
        escena.hablando = h;
        escena.pensando = false;
        if (h && ["piensa", "neutral"].includes(escena.cara.expresion)) escena.expresar("explica");
      },
    );
    vivo = v;
    try {
      const r = await preguntar(
        turnos.slice(-8),
        "Conversación libre: Sophia está en el computador y te pregunta algo (es estudiante de medicina)",
        "rapido",
        {
          texto: (d) => {
            if (my !== turnoId) return;
            todo += d;
            const x = cortarFrases(resto + d, primera);
            resto = x.resto;
            if (x.listas.length) primera = false;
            for (const f of x.listas) if (!esMarca(f)) v.push(f);
          },
          gesto: (g) => my === turnoId && EXPRESIONES.includes(g as Expresion) && expresar(g as Expresion, ["celebra", "sorprendido", "preocupado", "confundido"].includes(g) ? 2500 : 0),
          preparando: (t) => {
            if (my !== turnoId) return;
            mostrarPanel(true);
            pizarra.dibujando(t);
          },
          esquema: (e) => {
            if (my !== turnoId) return;
            mostrarPanel(true);
            pizarra.mostrarEsquema(e);
            escena.apuntarPx(innerWidth - BASE_W - 40, innerHeight / 2, 2); // señala el esquema que apareció a su lado
          },
          imagen: (i) => {
            if (my !== turnoId) return;
            mostrarPanel(true);
            pizarra.mostrarImagen(i);
          },
        },
        corte.signal,
      );
      if (my !== turnoId) return;
      if (resto.trim() && !esMarca(resto)) v.push(resto);
      if (!todo.trim() && r.text) v.push(r.text);
      v.close();
      turnos.push({ role: "assistant", content: r.text || sinMarcas(todo) });
      await v.done;
      if (my !== turnoId) return;
      pizarra.completar();
      escena.expresar("neutral");
      escucha.abrirVentana(9000); // puedes contestarle sin nombrarlo por unos segundos
      decir($("#globo-t").textContent || "", 7000);
      if (!$("#panel").hidden) ocultarPanel = window.setTimeout(() => mostrarPanel(false), 60000);
    } catch (e: any) {
      if (e?.name === "AbortError" || my !== turnoId) return;
      v.stop();
      escena.pensando = false;
      expresar("preocupado", 3000);
      decir(`⚠️ ${e?.message || "No pude responder"}`, 6000);
    }
  }

  /* ---------------- escucha con su nombre ---------------- */
  const escucha = escucharNombre({
    onPedido: (t) => void responder(t),
    onNombreSolo: () => {
      callar();
      turnoId++;
      escena.hacer("saludar", 1.2);
      escena.saltar(2.4);
      expresar("feliz", 1500);
      decir("¿Sí? 👂", 5000);
      const v = vozEnVivo((x) => (escena.cara.boca = x), undefined, (h) => (escena.hablando = h));
      vivo = v;
      v.push("¿Sí?");
      v.close();
      escucha.abrirVentana(9000);
    },
    onEmpiezaAHablar: () => {
      if (escena.hablando) return; // lo interrumpes solo si lo nombras
      escena.escuchando = true;
      setTimeout(() => (escena.escuchando = false), 2500);
    },
    ocupado: () => escena.hablando,
  });
  const pintarOido = () => {
    $("#m-oido").textContent = escucha.encendida ? "👂" : "🔇";
    $("#m-oido").title = escucha.encendida ? "Escuchando «Cinnabot» (toca para apagar)" : "Micrófono apagado (toca para encender)";
  };
  escucha.encender().then(pintarOido);
  $("#m-oido").onclick = async () => {
    if (escucha.encendida) escucha.apagar();
    else await escucha.encender();
    pintarOido();
  };

  /* ---------------- escribirle ---------------- */
  $("#m-teclado").onclick = () => {
    $("#f-c").hidden = !$("#f-c").hidden;
    $("#globo").hidden = false;
    acomodar();
    if (!$("#f-c").hidden) $<HTMLInputElement>("#i-c").focus();
  };
  $<HTMLFormElement>("#f-c").onsubmit = (e) => {
    e.preventDefault();
    const t = $<HTMLInputElement>("#i-c").value.trim();
    $<HTMLInputElement>("#i-c").value = "";
    $("#f-c").hidden = true;
    if (t) void responder(t);
  };

  /* ---------------- documentos ---------------- */
  let intencion: Intencion = "leer";
  const recibirDocs = (fs: File[]) => {
    callar();
    turnoId++;
    expresar("sorprendido", 1400);
    escena.saltar(3);
    decir(fs.length === 1 ? `📄 ¡Uh, «${fs[0].name}»! Lo abro…` : `📚 ¡${fs.length} documentos! Los abro…`);
    // desde el compañero se queda en segundo plano: el lector se abre como miniventana flotante (⤢ lo agranda)
    abrirArchivos(fs, (m) => decir(m, 6000), intencion, false, true);
    intencion = "leer";
  };
  prepararSoltar(null, recibirDocs);
  $<HTMLInputElement>("#i-archivo").accept = ACEPTA_INPUT;
  $("#m-doc").onclick = () => ((intencion = "leer"), $<HTMLInputElement>("#i-archivo").click());
  $("#m-clase").onclick = () => ((intencion = "clase"), $<HTMLInputElement>("#i-archivo").click());
  // la biblioteca necesita espacio: le pide al lector (ventana grande) que la muestre
  $("#m-biblio").onclick = () => {
    callar();
    turnoId++;
    try {
      localStorage.setItem("cinna-biblioteca", JSON.stringify({ t: Date.now() }));
    } catch {}
    esc?.mostrarLector?.(true);
  };
  $<HTMLInputElement>("#i-archivo").onchange = (e) => {
    const fs = [...((e.target as HTMLInputElement).files || [])];
    (e.target as HTMLInputElement).value = "";
    if (fs.length) recibirDocs(fs);
  };
  // mientras está oculto (abriste el lector), se calla y apaga su micrófono; al volver, lo prende de nuevo
  let oidoAntes = true;
  esc?.onVisible?.((v: boolean) => {
    if (!v) {
      oidoAntes = escucha.encendida;
      callar();
      turnoId++;
      escucha.apagar();
    } else if (oidoAntes) escucha.encender().then(pintarOido);
  });
  $("#m-casa").onclick = () => esc?.cerrarCompanero?.();
  // cerrar del todo: se despide con la mano y se cierra el programa
  $("#m-salir").onclick = () => {
    callar();
    turnoId++;
    escucha.apagar();
    escena.hacer("saludar", 1.2);
    expresar("feliz");
    decir("¡Chao! Nos vemos 🌸");
    setTimeout(() => (esc?.salir ? esc.salir() : window.close()), 1100);
  };

  /* ---------------- arrastrarlo con el mouse (y tocarlo) ---------------- */
  let arrastre: { x: number; y: number; movio: number } | null = null;
  window.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !escena.tocaCinnabot(e.clientX, e.clientY)) return;
    arrastre = { x: e.screenX, y: e.screenY, movio: 0 };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  });
  window.addEventListener("pointermove", (e) => {
    document.body.classList.toggle("sobre-cinnabot", escena.tocaCinnabot(e.clientX, e.clientY) || !!(e.target as HTMLElement).closest?.("#menu"));
    if (!arrastre) return;
    const dx = e.screenX - arrastre.x;
    const dy = e.screenY - arrastre.y;
    if (!dx && !dy) return;
    arrastre.movio += Math.abs(dx) + Math.abs(dy);
    arrastre.x = e.screenX;
    arrastre.y = e.screenY;
    esc?.moverVentana?.(dx, dy);
  });
  window.addEventListener("pointerup", () => {
    if (!arrastre) return;
    const toque = arrastre.movio < 6;
    arrastre = null;
    if (!toque) return;
    // un toque: si habla, se calla; si no, te saluda y te escucha
    if (escena.hablando || escena.pensando) {
      callar();
      turnoId++;
      expresar("sorprendido", 1200);
      decir("", 0);
    } else {
      escena.hacer("saludar", 1.6);
      escena.saltar(2.6);
      expresar("feliz", 1800);
      decir("¡Hola! Dime «Cinnabot» y lo que necesites 🌸", 5000);
      escucha.abrirVentana(9000);
    }
  });

  /* ---------------- saludo al aparecer ---------------- */
  setTimeout(() => {
    escena.hacer("saludar", 2.4);
    escena.saltar(3);
    expresar("feliz", 2500);
    decir("¡Aquí estoy! Llámame diciendo «Cinnabot» 🌸", 6000);
  }, 700);
  (window as any).__companero = { escena, responder, decir, pizarra }; // para pruebas
}
