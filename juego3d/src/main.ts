/**
 * Arranque e interfaz: pantalla de carga, título, cinemática de la introducción, tarjeta del capítulo, HUD, letreros, avisos,
 * diálogos, pausa, controles táctiles y pantalla final. El juego en sí vive en juego.ts.
 */
import { Entrada } from "./entrada";
import { Juego, type AvisosUI, type Hud, type Resumen } from "./juego";
import { NIVELES, REINOS } from "./niveles";
import { dibujarMapa, prepararMapa, type Mapa } from "./mapa";
import type { LetreroDef } from "./tipos";
import type { Calidad } from "./post";
import { VERSION } from "./version";
import { nivelCinnaria, nubotinesLiberados, type AvanceCinnaria } from "./nivelCinnaria";
import { cristalesJuntados } from "./canje";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const lienzo = $<HTMLCanvasElement>("lienzo");
const params = new URLSearchParams(location.search);

/** ¿Equipo sin tarjeta gráfica? (o ?liviano en la dirección): menos efectos para que vaya fluido. */
function esLiviano(): boolean {
  if (params.has("liviano")) return true;
  if (params.has("completo")) return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    const r = ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    if (/swiftshader|llvmpipe|software/i.test(r)) return true;
  } catch {
    /* sin datos: se asume normal */
  }
  return false;
}

/**
 * Nivel a jugar: ?nivel=N (1…24: ocho reinos de tres niveles), y hasta dónde llegó (se guarda al terminar
 * cada nivel). Si no se dice, se juega el último nivel abierto.
 */
const CLAVE_AVANCE = "reino:mapa";
const CLAVE_VISTOS = "reino:mapa-vistos";
// desde la versión 1.1 el juego empieza de cero una vez: el avance de antes (de los capítulos viejos o de
// pruebas) abría reinos de más, y se empieza solo con el Reino de las Nubes
try {
  if (localStorage.getItem("reino:progreso") !== "2") {
    for (const k of [CLAVE_AVANCE, CLAVE_VISTOS, "reino:avance"]) localStorage.removeItem(k);
    localStorage.setItem("reino:progreso", "2");
  }
} catch {
  /* sin almacenamiento: se empieza igual desde el principio */
}
function avance(): number {
  try {
    const v = Number(localStorage.getItem(CLAVE_AVANCE));
    return v ? Math.min(NIVELES.length, Math.max(1, v)) : 1;
  } catch {
    return 1;
  }
}
function vistos(): number {
  try {
    return Number(localStorage.getItem(CLAVE_VISTOS)) || 1;
  } catch {
    return 1;
  }
}
/** ¿Se está visitando Cinnaria? (?nivel=cinnaria: la ciudad de Cinnabot, con los amigos rescatados) */
const EN_CINNARIA = params.get("nivel") === "cinnaria";
/** Misiones cumplidas de un nivel (se guardan al terminarlo). */
function misionesDe(nombre: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(`reino:misiones:${nombre}`) ?? "[]");
  } catch {
    return [];
  }
}
/** Quién volvió a Cinnaria: los amigos de los jefes ya vencidos y los Nubotines liberados. */
function avanceCinnaria(): AvanceCinnaria {
  const a = avance();
  return {
    amigos: REINOS.map((_, k) => {
      const jefe = NIVELES.find((n) => n.reino === k && n.amigo);
      return !!jefe && (a > jefe.numero || misionesDe(jefe.nombre).includes("meta"));
    }),
    abiertos: REINOS.map((_, k) => {
      const primero = NIVELES.find((n) => n.reino === k);
      return !!primero && a >= primero.numero;
    }),
    reinos: REINOS.map((r) => r.nombre),
    nubotines: nubotinesLiberados(NIVELES),
    cristales: cristalesJuntados(NIVELES),
  };
}
const numNivel = Math.min(NIVELES.length, Math.max(1, Number(params.get("nivel")) || avance()));
const NIVEL = EN_CINNARIA ? nivelCinnaria(avanceCinnaria()) : NIVELES[numNivel - 1];
const REINO = REINOS[NIVEL.reino ?? 0];
const ETAPA = NIVEL.etapa ?? 1;
function irANivel(n: number) {
  const q = new URLSearchParams(location.search);
  q.set("nivel", String(n));
  q.set("jugar", "");
  location.search = q.toString();
}
function irACinnaria() {
  const q = new URLSearchParams(location.search);
  q.set("nivel", "cinnaria");
  q.set("jugar", "");
  location.search = q.toString();
}

/** Calidad gráfica: ?calidad=alta|media|baja, lo guardado en la pausa, o según el equipo. */
const CLAVE_CALIDAD = "reino:calidad";
function calidadInicial(): Calidad {
  const q = params.get("calidad");
  if (q === "alta" || q === "media" || q === "baja") return q;
  if (params.has("liviano")) return "baja";
  if (params.has("completo")) return "alta";
  try {
    const g = localStorage.getItem(CLAVE_CALIDAD);
    if (g === "alta" || g === "media" || g === "baja") return g;
  } catch {
    /* sin almacenamiento */
  }
  return esLiviano() ? "baja" : "alta";
}

/* ---------------- interfaz ---------------- */
let timerAviso = 0;
let timerContadores = 0;
let hudPrevio = "";
function mostrarContadores(ms = 2600) {
  const c = $("contadores");
  c.classList.add("ver");
  clearTimeout(timerContadores);
  timerContadores = window.setTimeout(() => c.classList.remove("ver"), ms);
}
let timerLetrero = 0;
let tarjetaHasta = 0;
let letreroPendiente: LetreroDef | null = null;
let timerDialogo = 0;
const ui: AvisosUI = {
  hud(h: Hud) {
    const vidas = $("vidas");
    const antes = vidas.querySelectorAll(".corazon:not(.vacio)").length;
    vidas.innerHTML = Array.from({ length: h.vidasMax }, (_, i) => `<i class="corazon ${i < h.vidas ? "" : "vacio"} ${i < h.vidas && i >= antes ? "late" : ""}"></i>`).join("");
    // los contadores se asoman un momento solo cuando algo cambia
    const clave = `${h.monedas}|${h.cristales}|${h.nubotines}`;
    if (hudPrevio && clave !== hudPrevio) mostrarContadores();
    hudPrevio = clave;
    const mon = $("monedas");
    if (mon.textContent !== String(h.monedas)) {
      mon.textContent = String(h.monedas);
      mon.parentElement!.classList.remove("pop");
      void mon.offsetWidth;
      mon.parentElement!.classList.add("pop");
    }
    $("cristales").innerHTML = h.cristales.map((c) => `<i class="gema ${c ? "si" : ""}"></i>`).join("");
    $("nubotines").innerHTML = h.nubotines.map((c) => `<i class="boti ${c ? "si" : ""}"></i>`).join("");
  },
  letrero(l: LetreroDef | null) {
    // mientras se ve la tarjeta del capítulo, el letrero espera
    letreroPendiente = l;
    const falta = tarjetaHasta - Date.now();
    if (l && falta > 0) {
      clearTimeout(timerLetrero);
      timerLetrero = window.setTimeout(() => letreroPendiente === l && ui.letrero(l), falta + 50);
      return;
    }
    const el = $("letrero");
    if (!l) {
      el.classList.add("oculto");
      return;
    }
    el.querySelector(".letrero-titulo")!.textContent = l.titulo;
    el.querySelector(".letrero-texto")!.textContent = l.texto;
    const teclas = entrada.ultimo === "tactil" ? ayudaTactil(l) : entrada.ultimo === "mando" ? ayudaMando(l) : l.teclas ?? [];
    el.querySelector(".letrero-teclas")!.innerHTML = teclas.map((t) => `<span>${t}</span>`).join("");
    el.classList.remove("oculto");
  },
  aviso(titulo, texto = "", tipo = "info") {
    const el = $("aviso");
    el.className = tipo;
    el.querySelector(".aviso-titulo")!.textContent = titulo;
    el.querySelector(".aviso-texto")!.textContent = texto;
    clearTimeout(timerAviso);
    timerAviso = window.setTimeout(() => el.classList.add("oculto"), tipo === "cristal" ? 2600 : 2200);
  },
  jefe(nombre, vida, max) {
    $("jefe").classList.remove("oculto");
    $("jefe-nombre").textContent = nombre;
    $("jefe-vida").style.width = `${(vida / max) * 100}%`;
  },
  jefeFin() {
    setTimeout(() => $("jefe").classList.add("oculto"), 900);
  },
  fundido() {
    const f = $("fundido");
    f.classList.add("si");
    requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove("si")));
  },
  dialogo(quien, texto) {
    const el = $("dialogo");
    el.querySelector(".dialogo-quien")!.textContent = quien;
    el.querySelector(".dialogo-texto")!.textContent = texto;
    el.classList.remove("oculto");
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    clearTimeout(timerDialogo);
    timerDialogo = window.setTimeout(() => el.classList.add("oculto"), 3400);
  },
  poder(nombre) {
    const el = $("poder");
    el.classList.toggle("oculto", !nombre);
    el.title = nombre === "guantes" ? "Guantes Resorte" : "";
  },
  cuenta(seg, juntadas = 0, total = 0) {
    const el = $("cuenta");
    if (seg == null) {
      el.classList.add("oculto");
      return;
    }
    el.classList.remove("oculto");
    el.classList.toggle("urgente", seg <= 3);
    el.innerHTML = `<b>${Math.max(0, seg)}</b><span>${juntadas}/${total}</span>`;
  },
  fin(r: Resumen) {
    // en Cinnaria, la Puerta Estrella devuelve al último nivel al que se llegó
    if (EN_CINNARIA) {
      irANivel(avance());
      return;
    }
    $("hud").classList.add("oculto");
    $("tactil").classList.add("oculto");
    const jefe = ETAPA === 3;
    $("fin-amigo").textContent = r.amigo ? `¡${r.amigo} se unió a tu aventura!` : `${REINO.nombre} · Nivel ${ETAPA} de 3`;
    $("fin-titulo").textContent = jefe ? `¡${REINO.nombre} liberado!` : "¡Nivel completado!";
    const sig = NIVELES[numNivel];
    try {
      if (sig) localStorage.setItem(CLAVE_AVANCE, String(Math.max(avance(), numNivel + 1)));
    } catch {
      /* sin almacenamiento */
    }
    const sigReino = sig ? REINOS[sig.reino ?? 0].nombre : "";
    $("fin-nota").textContent = !sig ? "¡Liberaste los ocho reinos! Pronto: la Fortaleza Tormenta." : jefe ? `En el mapa se abrieron las nubes: ¡apareció el ${sigReino}!` : `Sigue: ${sig.nombre}${sig.etapa === 3 ? " (¡el jefe del reino!)" : ""}.`;
    $("btn-fin-mapa").classList.toggle("suave", !jefe);
    $("btn-siguiente-cap").classList.toggle("oculto", !sig);
    $("fin-cristales").textContent = `${r.cristales}/${r.totalCristales}`;
    $("fin-nubotines").textContent = `${r.nubotines}/${r.totalNubotines}`;
    $("fin-monedas").textContent = String(r.monedas);
    const s = Math.floor(r.tiempo);
    $("fin-tiempo").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    // las misiones del nivel (las secretas se ven «???» hasta cumplirlas alguna vez)
    const lista = $("fin-misiones");
    lista.innerHTML = "";
    for (const m of r.misiones ?? []) {
      const li = document.createElement("li");
      li.className = m.hecha ? "hecha" : "";
      li.innerHTML = `<span class="marca">${m.hecha ? "★" : "☆"}</span><span>${m.secreta ? "???" : m.texto}</span>${m.nueva ? '<em>¡Nueva!</em>' : ""}`;
      lista.appendChild(li);
    }
    lista.classList.toggle("oculto", !r.misiones?.length);
    $("fin").classList.remove("oculto");
  },
};

function ayudaTactil(l: LetreroDef): string[] {
  const t = l.titulo.toLowerCase();
  if (t.includes("máquina")) return ["✊ = jugar"];
  if (t === "cinnaria") return l.teclas ?? [];
  if (t.includes("arriba")) return ["Palanca = moverse", "⤒ = saltar"];
  if (t.includes("orejas")) return ["Mantén ⤒ en el aire"];
  if (t.includes("voltereta")) return ["⤓ + ⤒"];
  if (t.includes("giro")) return ["Mantén ✊ y suelta"];
  if (t.includes("lateral")) return ["Corre, cambia de lado y ⤒"];
  if (t.includes("largo")) return ["Corre + ⤓ + ⤒"];
  if (t.includes("pared")) return ["Contra la pared: ⤒", "Deslizando: ⤒ otra vez"];
  if (t.includes("tnt")) return ["✊ de lejos = ¡pum!"];
  if (t.includes("cuesta")) return ["Escóndete a los lados"];
  if (t.includes("bomba de nube")) return ["En el aire: ⤓"];
  if (t.includes("salto bomba")) return ["Bomba → ⤒ al caer"];
  if (t.includes("nubarrones")) return ["Saltar encima", "✊ = golpe"];
  return ["✊ = golpe"];
}
function ayudaMando(l: LetreroDef): string[] {
  return ayudaTactil(l).map((s) => s.replace(/⤒/g, "A").replace(/✊/g, "X").replace(/⤓/g, "B").replace("Palanca", "Palanca izquierda"));
}

/* ---------------- controles ---------------- */
const entrada = new Entrada($("juego"));
entrada.alCambiarControl = (c) => {
  $("tactil").classList.toggle("oculto", c !== "tactil" || !juego?.jugando);
};
function prepararTactil() {
  const palanca = $("palanca");
  const perilla = $("perilla");
  let id: number | null = null;
  const mover = (e: PointerEvent) => {
    const r = palanca.getBoundingClientRect();
    const cx = r.left + r.width / 2,
      cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2),
      dy = (e.clientY - cy) / (r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > 1) (dx /= m), (dy /= m);
    entrada.tactil.x = dx;
    entrada.tactil.z = dy;
    perilla.style.transform = `translate(${dx * 38}px, ${dy * 38}px)`;
  };
  palanca.addEventListener("pointerdown", (e) => {
    id = e.pointerId;
    palanca.setPointerCapture(e.pointerId);
    mover(e);
  });
  palanca.addEventListener("pointermove", (e) => e.pointerId === id && mover(e));
  const soltar = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = null;
    entrada.tactil.x = entrada.tactil.z = 0;
    perilla.style.transform = "";
  };
  palanca.addEventListener("pointerup", soltar);
  palanca.addEventListener("pointercancel", soltar);
  const boton = (elId: string, clave: "salto" | "golpe" | "agacha") => {
    const b = $(elId);
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      entrada.tactil[clave] = true;
      b.classList.add("activa");
    });
    const fin = () => {
      entrada.tactil[clave] = false;
      b.classList.remove("activa");
    };
    b.addEventListener("pointerup", fin);
    b.addEventListener("pointercancel", fin);
  };
  boton("t-salto", "salto");
  boton("t-golpe", "golpe");
  boton("t-agacha", "agacha");
  window.addEventListener("touchstart", () => entrada.usar("tactil"), { passive: true });
}
prepararTactil();

/* ---------------- cinemática ---------------- */
for (const el of document.querySelectorAll(".version")) el.textContent = VERSION;
$("pie-capitulo").textContent = EN_CINNARIA ? "De visita en Cinnaria" : `${REINO.nombre} · Nivel ${ETAPA}: ${NIVEL.nombre}`;
let vueloMapa: Mapa | null = null;
const uiCine = {
  subtitulo(texto: string | null) {
    const el = $("cine-texto");
    if (!texto) return el.classList.remove("visible");
    // el texto nuevo entra con un fundido corto
    el.classList.remove("visible");
    setTimeout(() => {
      el.textContent = texto;
      el.classList.add("visible");
    }, 180);
  },
  vuelo(listo: (() => void) | null) {
    const cont = $("cine-vuelo");
    vueloMapa?.cerrar();
    vueloMapa = null;
    if (!listo) {
      cont.classList.add("oculto");
      if (juego) juego.dormido = false;
      return;
    }
    cont.classList.remove("oculto");
    if (juego) juego.dormido = true;
    vueloMapa = dibujarMapa(cont, document.createElement("div"), {
      avance: 1,
      actual: 1,
      vistos: 0,
      alJugar() {},
      alVer() {},
      vuelo: { alTerminar: listo, subtitulo: (t) => uiCine.subtitulo(t), fundido: (k) => uiCine.fundido(k) },
    });
  },
  fundido(k: number, color = "#0b0a1c") {
    const f = $("cine-fundido");
    f.style.opacity = String(k);
    if (k > 0) f.style.background = color;
  },
  destello() {
    const b = $("cine-blanco");
    b.style.opacity = "0.85";
    setTimeout(() => (b.style.opacity = "0"), 90);
  },
};
function verCinematica() {
  ir("cine");
  requestAnimationFrame(() => $("cine").classList.add("activo"));
  juego!.cinematica(uiCine, () => {
    $("cine").classList.remove("activo");
    empezarCapitulo();
  });
}

/* ---------------- flujo ---------------- */
let juego: Juego | null = null;
let estado: "carga" | "titulo" | "mapa" | "cine" | "jugando" | "pausa" | "controles" | "fin" = "carga";
let volverDeControles: "titulo" | "pausa" = "titulo";

function ir(e: typeof estado) {
  estado = e;
  $("titulo").classList.toggle("oculto", e !== "titulo");
  $("cine").classList.toggle("oculto", e !== "cine");
  $("mapa").classList.toggle("oculto", e !== "mapa");
  $("pausa").classList.toggle("oculto", e !== "pausa");
  $("controles").classList.toggle("oculto", e !== "controles");
  $("hud").classList.toggle("oculto", e !== "jugando" && e !== "pausa");
  $("juego").classList.toggle("en-pausa", e === "pausa" || e === "controles");
  $("tactil").classList.toggle("oculto", e !== "jugando" || entrada.ultimo !== "tactil");
}

function empezarCapitulo() {
  ir("jugando");
  juego!.comenzar();
  const c = $("capitulo");
  $("cap-numero").textContent = EN_CINNARIA ? "De visita" : `${ETAPA} de 3`;
  $("cap-nombre").textContent = NIVEL.nombre;
  const enCasa = NIVEL.cinnaria?.amigos.filter(Boolean).length ?? 0;
  $("cap-meta").textContent = EN_CINNARIA ? `La ciudad de Cinnabot · ${enCasa} de 8 amigos en casa` : `${REINO.nombre} · ${NIVEL.meta}`;
  c.classList.remove("oculto");
  tarjetaHasta = Date.now() + 3300;
  setTimeout(() => c.classList.add("oculto"), 3700);
}

function pausar(p: boolean) {
  if (!juego) return;
  if (p && estado === "jugando") {
    juego.pausar(true);
    ir("pausa");
  } else if (!p && estado === "pausa") {
    juego.pausar(false);
    ir("jugando");
  }
}

$("btn-comenzar").onclick = () => {
  juego?.sonido.activar();
  // la cinemática cuenta la historia: solo antes del capítulo 1
  if (numNivel === 1 && !EN_CINNARIA) verCinematica();
  else empezarCapitulo();
};
// el mapa del mundo: se puede jugar cualquier nivel ya abierto
let volverDelMapa: "titulo" | "fin" = "titulo";
let mapa: Mapa | null = null;
function cerrarMapa() {
  mapa?.cerrar();
  mapa = null;
  if (juego) juego.dormido = false;
  juego?.pausar(false);
}
function abrirMapa(desde: "titulo" | "fin") {
  volverDelMapa = desde;
  if (desde === "fin") $("fin").classList.add("oculto");
  ir("mapa");
  // el juego se pausa mientras se ve el mapa (el mapa tiene su propio dibujo 3D)
  juego?.pausar(true);
  if (juego) juego.dormido = true;
  mapa = dibujarMapa($("mapa-lienzo"), $("mapa-panel"), {
    avance: avance(),
    actual: desde === "fin" ? Math.min(NIVELES.length, numNivel + 1) : numNivel,
    vistos: vistos(),
    alJugar: (n) => {
      if (n === numNivel && volverDelMapa === "titulo" && !EN_CINNARIA) {
        cerrarMapa();
        ir("titulo");
        $("btn-comenzar").click();
      } else irANivel(n);
    },
    alEntrarCinnaria: irACinnaria,
    alVer: (k) => {
      try {
        localStorage.setItem(CLAVE_VISTOS, String(Math.max(vistos(), k)));
      } catch {
        /* sin almacenamiento */
      }
    },
  });
  $("mapa-lienzo").focus();
}
$("btn-capitulos").onclick = () => abrirMapa("titulo");
$("btn-cinnaria").onclick = irACinnaria;
$("btn-cinnaria").classList.toggle("oculto", EN_CINNARIA);
$("btn-fin-mapa").onclick = () => abrirMapa("fin");
$("btn-cerrar-mapa").onclick = () => {
  cerrarMapa();
  if (volverDelMapa === "fin") {
    ir("fin");
    $("fin").classList.remove("oculto");
  } else ir("titulo");
};
$("btn-siguiente-cap").onclick = () => irANivel(numNivel + 1);
$("btn-saltar-cine").onclick = () => juego?.saltarCinematica();
$("btn-controles").onclick = () => {
  volverDeControles = "titulo";
  ir("controles");
};
$("btn-controles-2").onclick = () => {
  volverDeControles = "pausa";
  ir("controles");
};
$("btn-cerrar-controles").onclick = () => ir(volverDeControles);
$("btn-continuar").onclick = () => pausar(false);
$("btn-pausa").onclick = () => pausar(true);
$("btn-reiniciar").onclick = () => location.reload();
$("btn-otra-vez").onclick = () => location.reload();
$("btn-musica").onclick = () => {
  const si = juego!.sonido.alternarMusica();
  $("btn-musica").textContent = `🎵 Música: ${si ? "sí" : "no"}`;
};
const NOMBRE_CALIDAD: Record<Calidad, string> = { alta: "alta", media: "media", baja: "baja (liviana)" };
$("btn-calidad").onclick = () => {
  const orden: Calidad[] = ["alta", "media", "baja"];
  const nueva = orden[(orden.indexOf(juego!.calidad) + 1) % 3];
  try {
    localStorage.setItem(CLAVE_CALIDAD, nueva);
  } catch {
    /* sin almacenamiento */
  }
  location.reload();
};
$("btn-sonido").onclick = () => {
  const silencio = juego!.sonido.alternarSilencio();
  $("btn-sonido").textContent = `${silencio ? "🔇" : "🔊"} Sonido: ${silencio ? "no" : "sí"}`;
};

// pausa con Esc / P / Start (con detección de «recién presionado»)
let pausaPrev = false;
function vigilarPausa() {
  requestAnimationFrame(vigilarPausa);
  if (!juego) return;
  const m = entrada.leer();
  if (m.pausa && !pausaPrev) {
    // en la pantalla de la Máquina de la Suerte, Esc vuelve a la plaza (no pausa)
    if (estado === "jugando" && juego.atrasMaquina()) pausaPrev = m.pausa;
    else if (estado === "jugando") pausar(true);
    else if (estado === "pausa") pausar(false);
  }
  pausaPrev = m.pausa;
}
vigilarPausa();
document.addEventListener("visibilitychange", () => document.hidden && pausar(true));
window.addEventListener("keydown", (e) => {
  if (e.code === "Enter" && estado === "titulo") $("btn-comenzar").click();
  else if ((e.code === "Enter" || e.code === "Escape") && estado === "cine") juego?.saltarCinematica();
  juego?.sonido.activar();
});
window.addEventListener("resize", () => juego?.redimensionar());

/* ---------------- arranque ---------------- */
async function arrancar() {
  try {
    juego = new Juego(lienzo, NIVEL, ui, () => entrada.leer(), { calidad: calidadInicial() });
    await juego.cargar((p) => ($("carga-barra").style.width = `${Math.round(p * 100)}%`));
    $("carga").classList.add("oculto");
    $("btn-calidad").textContent = `✨ Gráficos: ${NOMBRE_CALIDAD[juego.calidad]}`;
    ir("titulo");
    // la isla del mapa se arma de a poco en segundo plano, para que el mapa abra al tiro
    setTimeout(prepararMapa, 2500);
    const dev = (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV;
    if (dev || params.has("depurar")) (window as unknown as Record<string, unknown>).__reino = { juego, ...juego.depurar(), ir, empezarCapitulo, verCinematica };
    if (params.has("jugar")) empezarCapitulo();
  } catch (err) {
    console.error(err);
    $("carga-texto").textContent = "No se pudo cargar el juego 😢 (¿el navegador tiene WebGL?)";
  }
}
void arrancar();
