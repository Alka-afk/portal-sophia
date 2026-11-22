/**
 * Cinnabot Clases 3D — la clase: eliges materia y tema, Cinnabot explica hablando, se mueve, gesticula,
 * dibuja el esquema en la pizarra al ritmo de lo que dice y muestra imágenes. Le hablas (o escribes) cuando quieras:
 * si lo interrumpes, se calla y te escucha.
 */
import { Escena } from "./escena";
import { Pizarra } from "./pizarra";
import { EXPRESIONES, type Expresion } from "./cara";
import { VoiceMic, vozEnVivo, cortarFrases, esMarca, sinMarcas, transcribir, type Vivo } from "./voz";
import { preguntar, guardarClase, hayLocal, type Msg } from "./cerebro";
import { ajustes, guardarAjustes, MODOS, VOCES_EDGE, type Modo } from "./ajustes";
import { abrirArchivos, prepararSoltar, ACEPTA_INPUT, type Intencion } from "./archivos";

/** El programa principal: la clase en el salón 3D. */
export function iniciarClase() {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
  const esc = (t: string) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  document.body.innerHTML = `
  <div id="escena"></div>
  <header class="barra">
    <div class="titulo"><span class="material">🎓</span><div><b id="t-tema">Clases con Cinnabot</b><small id="t-materia">en 3D</small></div></div>
    <div class="modos" role="radiogroup" aria-label="Modo de la clase">${MODOS.map((m) => `<button role="radio" data-modo="${m.id}" title="${m.desc}">${m.nombre}</button>`).join("")}</div>
    <div class="acciones">
      <span id="cerebro" class="chip" title="Qué IA está pensando">☁️ Portal</span>
      <button id="b-companero" title="Cinnabot en una miniventana encima de todo (mientras usas el navegador)">🫧 Compañero</button>
      <button id="b-doc" title="Abrir un documento para que Cinnabot te lo explique">📄 Documento</button>
      <button id="b-guardar" title="Guardar la clase como apunte">💾 Guardar</button>
      <button id="b-ajustes" title="Voz e IA">⚙️</button>
      <button id="b-pantalla" title="Pantalla completa">⛶</button>
    </div>
  </header>
  <div id="subtitulos"><p id="oido"></p><p id="dicho"></p></div>
  <footer class="abajo">
    <button id="b-mic" class="mic" aria-label="Micrófono">🎙️</button>
    <form id="f-escribir"><input id="i-escribir" placeholder="Háblale o escribe tu pregunta…" autocomplete="off"><button aria-label="Enviar">➤</button></form>
    <span id="estado">…</span>
  </footer>
  <section id="inicio" class="panel inicio">
    <h1>Clases con <span>Cinnabot</span> 3D</h1>
    <p>Elige de qué quieres la clase. Cinnabot explica hablando, dibuja en la pizarra y te puedes meter cuando quieras.</p>
    <div id="materias" class="materias"></div>
    <input id="i-materia" placeholder="Materia (ej. Patología)">
    <input id="i-tema" placeholder="Tema (opcional, ej. Granuloma y tuberculosis)">
    <button id="b-empezar" class="grande">Empezar la clase →</button>
    <div class="o-separador"><span>o</span></div>
    <button id="b-clase-docs" class="grande sec-grande">📚 Subir documentos y hacer clase</button>
    <small class="nota">PDF, PowerPoint, Word o imágenes (puedes elegir varios: un banco de preguntas y un apunte, por ejemplo). Cinnabot los lee, razona y prepara la clase.</small>
    <small id="aviso-local"></small>
  </section>
  <input id="i-archivo" type="file" multiple hidden>
  <div id="soltar" hidden><div>📄 Suelta el documento y Cinnabot te lo explica</div></div>
  <section id="ajustes" class="panel lateral" hidden>
    <h2>Voz e IA</h2>
    <label>Voz de Cinnabot<select id="s-voz">${VOCES_EDGE.map((v) => `<option value="edge:${v.id}">Edge · ${v.nombre}</option>`).join("")}<option value="portal">Voz del portal (Deepgram / Gemini)</option></select></label>
    <label>Velocidad <input id="r-vel" type="range" min="0.8" max="1.5" step="0.05"><output id="o-vel"></output></label>
    <label>Quién piensa<select id="s-cerebro"><option value="auto">Automático (portal; si falla, la IA de este PC)</option><option value="portal">Solo el portal (más inteligente)</option><option value="local">Solo la IA de este PC (sin internet)</option></select></label>
    <label>Modelo local (Ollama)<input id="i-modelo"></label>
    <p id="estado-local" class="nota"></p>
    <button id="b-probar">🔊 Probar la voz</button>
    <button id="b-cerrar-aj" class="sec">Listo</button>
  </section>
  <section id="guardar" class="panel lateral" hidden>
    <h2>Guardar la clase como apunte</h2>
    <p class="nota">Cinnabot la resume y la guarda en el cuaderno que elijas.</p>
    <div id="cuadernos" class="materias"></div>
    <button id="b-cerrar-g" class="sec">Cancelar</button>
  </section>`;

  const escena = new Escena($("#escena"));
  (window as any).__escena = escena; // para pruebas
  const pizarra = new Pizarra(escena.pizarraEl);
  pizarra.portada("Cinnabot", "¿Qué estudiamos hoy?");

  /* ------------------------------ estado ------------------------------ */
  let turnos: Msg[] = [];
  let vivo: Vivo | null = null;
  let corte: AbortController | null = null;
  let turnoId = 0;
  let mic: VoiceMic | null = null;
  let fase: "inicio" | "escuchando" | "pensando" | "hablando" = "inicio";
  let volverNeutral = 0;

  const setFase = (f: typeof fase) => {
    fase = f;
    escena.pensando = f === "pensando";
    escena.hablando = f === "hablando";
    escena.escuchando = f === "escuchando";
    $("#estado").textContent = { inicio: "", escuchando: "Te escucho… 🎧", pensando: "Pensando… 💭", hablando: "Hablando (tócalo o háblale para interrumpir)" }[f];
    document.body.dataset.fase = f;
  };
  const expresar = (e: Expresion, ms = 0) => {
    escena.expresar(e);
    clearTimeout(volverNeutral);
    if (ms) volverNeutral = window.setTimeout(() => escena.expresar(fase === "hablando" ? "explica" : "neutral"), ms);
  };

  /** «Materia: tema», o solo la materia si no eligió tema. */
  const temaClase = () => (ajustes.tema ? `${ajustes.materia}: ${ajustes.tema}` : ajustes.materia);

  /* ------------------------------ un turno ------------------------------ */
  async function turno(texto: string, visible = true) {
    texto = texto.trim();
    if (!texto) return;
    callar();
    const my = ++turnoId;
    if (visible) $("#oido").textContent = `Tú: «${texto}»`;
    $("#dicho").textContent = "";
    turnos.push({ role: "user", content: texto });
    setFase("pensando");
    expresar("piensa");
    const tema = temaClase();
    corte = new AbortController();
    let todo = "";
    let resto = "";
    let primera = true;
    let quietoDesde = performance.now();
    vivo = vozEnVivo(
      (v) => (escena.cara.boca = v),
      (dicho, i, total, frase, cerrado) => {
        if (my !== turnoId) return;
        $("#dicho").textContent = frase; // subtítulo: la frase que está diciendo
        // la pizarra va al ritmo de la voz: aparece lo que nombra; Cinnabot mira y señala la pieza
        const antes = pizarra.piezaFoco;
        pizarra.sincronizar(dicho, i, cerrado ? total : total + 2, frase);
        if (pizarra.piezaFoco >= 0 && pizarra.piezaFoco !== antes && escena.pizarraActiva) {
          escena.mirar("pizarra");
          escena.hacer("senalar", 1.8);
          setTimeout(() => my === turnoId && escena.mirar("camara"), 1900);
          quietoDesde = performance.now();
          return;
        }
        if (performance.now() - quietoDesde > 2600) {
          pizarra.avanzar();
          quietoDesde = performance.now();
        }
        gestoDeFrase(frase, i);
      },
      (h) => {
        if (my !== turnoId) return;
        if (h && fase !== "hablando") {
          setFase("hablando");
          if (["piensa", "neutral"].includes(escena.cara.expresion)) escena.expresar("explica");
        }
      },
    );
    const v = vivo;
    try {
      const r = await preguntar(
        turnos.slice(-10),
        tema,
        ajustes.modo,
        {
          texto: (d) => {
            if (my !== turnoId) return;
            todo += d;
            const x = cortarFrases(resto + d, primera);
            resto = x.resto;
            if (x.listas.length) primera = false;
            for (const f of x.listas) if (!esMarca(f)) v.push(f);
          },
          gesto: (g) => my === turnoId && EXPRESIONES.includes(g as Expresion) && expresar(g as Expresion, ["celebra", "sorprendido", "preocupado", "confundido"].includes(g) ? 2600 : 0),
          preparando: (t) => {
            if (my !== turnoId) return;
            pizarra.dibujando(t);
            escena.colocar("pizarra");
          },
          esquema: (e) => {
            if (my !== turnoId) return;
            pizarra.mostrarEsquema(e);
            escena.colocar("pizarra");
            escena.mirar("pizarra");
            escena.hacer("senalar", 1.5);
            setTimeout(() => my === turnoId && escena.mirar("camara"), 1600);
          },
          imagen: (i) => {
            if (my !== turnoId) return;
            pizarra.mostrarImagen(i);
            escena.colocar("pizarra");
          },
          cerebro: (q) => ($("#cerebro").textContent = q === "portal" ? "☁️ Portal" : "💻 IA local"),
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
      $("#dicho").textContent = "";
      expresar("neutral");
      if (Math.random() < 0.5) escena.saltar(1.8); // «tu turno»
      escuchar();
    } catch (e: any) {
      if (e?.name === "AbortError" || my !== turnoId) return;
      v.stop();
      $("#dicho").textContent = `⚠️ ${e?.message || "No pude responder"}`;
      expresar("preocupado", 3000);
      escuchar();
    }
  }

  /** Un gesto para cada frase que dice: pregunta → palmas arriba; exclamación → brazos abiertos o saltito; si no, explica con la mano. */
  function gestoDeFrase(frase: string, i: number) {
    const f = frase.trim();
    if (/\?\s*$/.test(f) || /^¿/.test(f)) {
      escena.hacer("preguntar", 2.2);
      if (!escena.pizarraActiva) escena.acercarse(2.2);
    } else if (/!\s*$/.test(f) || /^¡/.test(f)) {
      escena.hacer("abrir", 1.6);
      if (Math.random() < 0.6) escena.saltar(2.6);
    } else if (i === 0) escena.hacer("abrir", 1.5);
    else {
      const q = Math.random();
      if (q < 0.45) escena.hacer("explicar", 2.2);
      else if (q < 0.7) escena.hacer("abrir", 1.4);
      else if (q < 0.8) escena.saltar(1.8);
    }
  }

  /** Corta lo que está diciendo o pensando (cuando lo interrumpes). */
  function callar() {
    vivo?.stop();
    vivo = null;
    corte?.abort();
    corte = null;
    escena.cara.boca = 0;
  }
  function escuchar() {
    setFase("escuchando");
  }

  /* ------------------------------ micrófono ------------------------------ */
  let cola = Promise.resolve();
  async function encenderMic() {
    if (mic) return;
    try {
      const m = new VoiceMic({
        onLevel: (l) => document.documentElement.style.setProperty("--nivel", l.toFixed(3)),
        isBusy: () => fase === "hablando",
        onSpeechStart: () => {
          if (fase === "hablando") {
            callar(); // lo interrumpes hablando
            turnoId++;
            escuchar();
          }
          $("#b-mic").classList.add("oye");
        },
        onUtterance: (wav) => {
          $("#b-mic").classList.remove("oye");
          // solo la transcripción va en orden; la respuesta no se espera aquí (si no, al interrumpir saldría lo anterior)
          cola = cola.then(async () => {
            try {
              const t = await transcribir(wav, `Clase de ${temaClase()}`);
              if (t) void turno(t);
              else if (fase === "escuchando") expresar("confundido", 1800);
            } catch {
              $("#estado").textContent = "No te escuché bien; puedes escribirme abajo.";
            }
          });
        },
      });
      await m.start();
      mic = m;
      $("#b-mic").classList.add("on");
    } catch {
      $("#estado").textContent = "Sin micrófono: escríbeme abajo 🌸";
    }
  }
  $("#b-mic").onclick = () => {
    if (mic) {
      mic.stop();
      mic = null;
      $("#b-mic").classList.remove("on");
    } else encenderMic();
  };
  $<HTMLFormElement>("#f-escribir").onsubmit = (e) => {
    e.preventDefault();
    const i = $<HTMLInputElement>("#i-escribir");
    const t = i.value;
    i.value = "";
    void turno(t);
  };
  escena.onClicCinnabot = () => {
    if (fase === "hablando" || fase === "pensando") {
      callar();
      turnoId++;
      escuchar();
      expresar("sorprendido", 1200);
    } else {
      // si le haces clic estando libre, se acerca contento y te saluda
      expresar("feliz", 2200);
      escena.acercarse(2.5);
      escena.hacer("saludar", 2);
    }
  };

  /* ------------------------------ modos ------------------------------ */
  const pintarModos = () => document.querySelectorAll<HTMLButtonElement>("[data-modo]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.modo === ajustes.modo)));
  document.querySelectorAll<HTMLButtonElement>("[data-modo]").forEach(
    (b) =>
      (b.onclick = () => {
        guardarAjustes({ modo: b.dataset.modo as Modo });
        pintarModos();
      }),
  );
  pintarModos();

  /* ------------------------------ inicio ------------------------------ */
  $<HTMLInputElement>("#i-materia").value = ajustes.materia;
  $<HTMLInputElement>("#i-tema").value = ajustes.tema;
  async function cargarMaterias() {
    try {
      const { loadIndice } = await import("../../src/shared/cuadernos");
      const ix = await loadIndice();
      const ms = ix.materias || [];
      $("#materias").innerHTML = ms.map((m) => `<button data-materia="${esc(m.nombre)}" data-id="${esc(m.id)}" style="--c:${esc(m.color || "#b69cff")}">${esc(m.icono || "📘")} ${esc(m.nombre)}</button>`).join("");
      $("#materias")
        .querySelectorAll<HTMLButtonElement>("button")
        .forEach((b) => (b.onclick = () => ($<HTMLInputElement>("#i-materia").value = b.dataset.materia || "")));
      return ms;
    } catch {
      return [];
    }
  }
  cargarMaterias();
  hayLocal().then((ok) => ($("#aviso-local").textContent = ok ? "💻 IA local lista en este PC (respaldo sin internet)" : ""));

  $("#b-empezar").onclick = () => {
    const materia = $<HTMLInputElement>("#i-materia").value.trim() || "Medicina";
    const tema = $<HTMLInputElement>("#i-tema").value.trim(); // opcional
    guardarAjustes({ materia, tema });
    $("#inicio").hidden = true;
    $("#t-tema").textContent = tema || materia;
    $("#t-materia").textContent = tema ? materia : "Tema libre";
    pizarra.portada(materia, tema || "¿Qué estudiamos hoy?");
    escena.acercarse(3.2); // se acerca a saludarte
    escena.hacer("saludar", 2.6);
    expresar("feliz", 2600);
    turnos = [];
    encenderMic();
    void turno(
      tema
        ? `Hola Cinnabot, dame una clase de ${tema} (${materia}). Empieza por lo más importante.`
        : `Hola Cinnabot, quiero estudiar ${materia} pero no tengo un tema fijo. Salúdame en una frase, proponme 3 o 4 temas importantes de ${materia} (si tengo apuntes de esa materia, básate en ellos) y pregúntame cuál quiero o si empiezas tú por el más importante.`,
      false,
    );
  };
  // Enter en cualquiera de los dos campos empieza la clase (sin bloquear las demás teclas)
  for (const id of ["#i-materia", "#i-tema"])
    $<HTMLInputElement>(id).addEventListener("keydown", (e) => {
      if (e.key === "Enter") $("#b-empezar").click();
    });
  setFase("inicio");
  setTimeout(() => (escena.acercarse(2.8), escena.hacer("saludar", 2.6), expresar("feliz", 2600)), 1200);

  /* ------------------------------ ajustes ------------------------------ */
  const sVoz = $<HTMLSelectElement>("#s-voz");
  sVoz.value = ajustes.voz === "portal" ? "portal" : `edge:${ajustes.vozEdge}`;
  if (!(window as any).escritorio) {
    // en la página solo está la voz del portal (Edge funciona en el programa de escritorio)
    sVoz.value = "portal";
    sVoz.disabled = true;
    sVoz.title = "En la página se usa la voz del portal; las voces de Edge están en el programa de escritorio.";
  }
  sVoz.onchange = () => (sVoz.value === "portal" ? guardarAjustes({ voz: "portal" }) : guardarAjustes({ voz: "edge", vozEdge: sVoz.value.slice(5) }));
  const rVel = $<HTMLInputElement>("#r-vel");
  rVel.value = String(ajustes.velocidad);
  const pintarVel = () => ($("#o-vel").textContent = `${Math.round(ajustes.velocidad * 100)}%`);
  pintarVel();
  rVel.oninput = () => (guardarAjustes({ velocidad: Number(rVel.value) }), pintarVel());
  const sCer = $<HTMLSelectElement>("#s-cerebro");
  sCer.value = ajustes.cerebro;
  sCer.onchange = () => guardarAjustes({ cerebro: sCer.value as any });
  const iMod = $<HTMLInputElement>("#i-modelo");
  iMod.value = ajustes.modeloLocal;
  iMod.onchange = () => (guardarAjustes({ modeloLocal: iMod.value.trim() || "qwen3:4b" }), revisarLocal());
  async function revisarLocal() {
    const ok = await hayLocal();
    $("#estado-local").innerHTML = ok
      ? `✅ Ollama está abierto y tiene <b>${esc(ajustes.modeloLocal)}</b>.`
      : `Para la IA sin internet: instala <b>Ollama</b> (ollama.com) y en una terminal escribe <code>ollama pull ${esc(ajustes.modeloLocal)}</code>.`;
  }
  $("#b-ajustes").onclick = () => {
    $("#ajustes").hidden = !$("#ajustes").hidden;
    revisarLocal();
  };
  $("#b-cerrar-aj").onclick = () => ($("#ajustes").hidden = true);
  $("#b-probar").onclick = () => {
    callar();
    const v = vozEnVivo((x) => (escena.cara.boca = x), undefined, (h) => (escena.hablando = h));
    vivo = v;
    expresar("feliz", 2500);
    v.push("¡Hola, Sophia! Así sueno ahora. ¿Te gusta esta voz?");
    v.close();
  };
  $("#b-pantalla").onclick = () => ((window as any).escritorio?.pantallaCompleta?.() ?? (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));

  /* ------------------------------ guardar como apunte ------------------------------ */
  $("#b-guardar").onclick = async () => {
    if (!turnos.some((t) => t.role === "assistant")) return ($("#estado").textContent = "Primero conversa un poco con Cinnabot y después guardas la clase.");
    $("#guardar").hidden = false;
    $("#cuadernos").innerHTML = "<p class='nota'>Cargando cuadernos…</p>";
    const { loadIndice } = await import("../../src/shared/cuadernos");
    const ix = await loadIndice().catch(() => null);
    const ms = ix?.materias || [];
    $("#cuadernos").innerHTML = ms.length ? ms.map((m) => `<button data-id="${esc(m.id)}" style="--c:${esc(m.color || "#b69cff")}">${esc(m.icono || "📘")} ${esc(m.nombre)}</button>`).join("") : "<p class='nota'>No pude cargar los cuadernos del portal.</p>";
    $("#cuadernos")
      .querySelectorAll<HTMLButtonElement>("button")
      .forEach(
        (b) =>
          (b.onclick = async () => {
            b.disabled = true;
            b.textContent = "Guardando…";
            try {
              const r = await guardarClase(turnos, temaClase(), b.dataset.id!);
              $("#guardar").hidden = true;
              $("#estado").textContent = `✅ Guardado «${r.apunte.titulo}» en ${r.cuaderno}`;
              expresar("celebra", 2600);
            } catch (e: any) {
              b.textContent = `⚠️ ${e?.message || "No se pudo"}`;
            }
          }),
      );
  };
  $("#b-cerrar-g").onclick = () => ($("#guardar").hidden = true);

  /* ------------------------------ compañero y documentos ------------------------------ */
  $("#b-companero").onclick = () => {
    callar();
    mic?.stop();
    mic = null;
    $("#b-mic").classList.remove("on");
    (window as any).escritorio?.abrirCompanero?.();
  };
  let intencion: Intencion = "leer";
  $<HTMLInputElement>("#i-archivo").accept = ACEPTA_INPUT;
  $("#b-doc").onclick = () => ((intencion = "leer"), $<HTMLInputElement>("#i-archivo").click());
  $("#b-clase-docs").onclick = () => ((intencion = "clase"), $<HTMLInputElement>("#i-archivo").click());
  $<HTMLInputElement>("#i-archivo").onchange = (e) => {
    const fs = [...((e.target as HTMLInputElement).files || [])];
    (e.target as HTMLInputElement).value = "";
    if (!fs.length) return;
    callar();
    expresar("sorprendido", 1500);
    abrirArchivos(fs, (m) => ($("#estado").textContent = m), intencion);
  };
  prepararSoltar($("#soltar"), (fs) => {
    callar();
    expresar("sorprendido", 1500);
    // si todavía no empieza la clase, soltar documentos = hacer clase con ellos
    abrirArchivos(fs, (m) => ($("#estado").textContent = m), $("#inicio").hidden ? "leer" : "clase");
  });
  // en la página (sin programa de escritorio) no hay compañero flotante
  if (!(window as any).escritorio) $("#b-companero").hidden = true;
}
