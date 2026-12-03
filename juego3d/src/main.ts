/**
 * Arranque e interfaz: pantalla de carga, título, historia, tarjeta del capítulo, HUD, letreros, avisos,
 * diálogos, pausa, controles táctiles y pantalla final. El juego en sí vive en juego.ts.
 */
import { Entrada } from "./entrada";
import { Juego, type AvisosUI, type Hud, type Resumen } from "./juego";
import { NIVEL_1 } from "./nivel1";
import type { LetreroDef } from "./tipos";
import type { Calidad } from "./post";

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
    $("hud").classList.add("oculto");
    $("tactil").classList.add("oculto");
    $("fin-amigo").textContent = `¡${r.amigo} se unió a tu aventura!`;
    $("fin-cristales").textContent = `${r.cristales}/${r.totalCristales}`;
    $("fin-nubotines").textContent = `${r.nubotines}/${r.totalNubotines}`;
    $("fin-monedas").textContent = String(r.monedas);
    const s = Math.floor(r.tiempo);
    $("fin-tiempo").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    $("fin").classList.remove("oculto");
  },
};

function ayudaTactil(l: LetreroDef): string[] {
  const t = l.titulo.toLowerCase();
  if (t.includes("arriba")) return ["Palanca = moverse", "⤒ = saltar"];
  if (t.includes("orejas")) return ["Mantén ⤒ en el aire"];
  if (t.includes("voltereta")) return ["⤓ + ⤒"];
  if (t.includes("giro")) return ["Mantén ✊ y suelta"];
  if (t.includes("lateral")) return ["Corre, cambia de lado y ⤒"];
  if (t.includes("largo")) return ["Corre + ⤓ + ⤒"];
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

/* ---------------- historia ---------------- */
const HISTORIA = [
  { dibujo: "☁️🏡☁️", texto: "Muy por encima de las nubes flota el Reino Nublar: un lugar suave y tranquilo donde vive Cinnabot con sus amigos." },
  { dibujo: "🌩️👑🌩️", texto: "Una noche llegó el Barón Granizo con su Tormenta Gris. Quiere conquistar el reino… ¡y volverlo todo gris!" },
  { dibujo: "🔒💎🔒", texto: "Encerró a Copito, Brisa, Gotita, Pompón y Lucero, y robó los Cristales Arcoíris que mantienen las nubes a flote." },
  { dibujo: "🤖✨🚀", texto: "Cinnabot despertó solo… pero con un propulsor nuevo que lo lleva flotando a todas partes. ¡Es hora de traer a sus amigos de vuelta!" },
];
let paginaHistoria = 0;
function mostrarHistoria() {
  const p = HISTORIA[paginaHistoria];
  $("historia-dibujo").textContent = p.dibujo;
  $("historia-texto").textContent = p.texto;
  $("historia-puntos").innerHTML = HISTORIA.map((_, i) => `<i class="${i === paginaHistoria ? "si" : ""}"></i>`).join("");
  $("btn-siguiente").textContent = paginaHistoria === HISTORIA.length - 1 ? "¡A jugar!" : "Siguiente";
}

/* ---------------- flujo ---------------- */
let juego: Juego | null = null;
let estado: "carga" | "titulo" | "historia" | "jugando" | "pausa" | "controles" | "fin" = "carga";
let volverDeControles: "titulo" | "pausa" = "titulo";

function ir(e: typeof estado) {
  estado = e;
  $("titulo").classList.toggle("oculto", e !== "titulo");
  $("historia").classList.toggle("oculto", e !== "historia");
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
  $("cap-numero").textContent = String(NIVEL_1.numero);
  $("cap-nombre").textContent = NIVEL_1.nombre;
  $("cap-meta").textContent = NIVEL_1.meta;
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
  paginaHistoria = 0;
  mostrarHistoria();
  ir("historia");
};
$("btn-siguiente").onclick = () => {
  if (paginaHistoria < HISTORIA.length - 1) {
    paginaHistoria++;
    mostrarHistoria();
  } else empezarCapitulo();
};
$("btn-saltar-historia").onclick = () => empezarCapitulo();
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
    if (estado === "jugando") pausar(true);
    else if (estado === "pausa") pausar(false);
  }
  pausaPrev = m.pausa;
}
vigilarPausa();
document.addEventListener("visibilitychange", () => document.hidden && pausar(true));
window.addEventListener("keydown", (e) => {
  if (e.code === "Enter" && estado === "titulo") $("btn-comenzar").click();
  else if (e.code === "Enter" && estado === "historia") $("btn-siguiente").click();
  juego?.sonido.activar();
});
window.addEventListener("resize", () => juego?.redimensionar());

/* ---------------- arranque ---------------- */
async function arrancar() {
  try {
    juego = new Juego(lienzo, NIVEL_1, ui, () => entrada.leer(), { calidad: calidadInicial() });
    await juego.cargar((p) => ($("carga-barra").style.width = `${Math.round(p * 100)}%`));
    $("carga").classList.add("oculto");
    $("btn-calidad").textContent = `✨ Gráficos: ${NOMBRE_CALIDAD[juego.calidad]}`;
    ir("titulo");
    const dev = (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV;
    if (dev || params.has("depurar")) (window as unknown as Record<string, unknown>).__reino = { juego, ...juego.depurar(), ir, empezarCapitulo };
    if (params.has("jugar")) empezarCapitulo();
  } catch (err) {
    console.error(err);
    $("carga-texto").textContent = "No se pudo cargar el juego 😢 (¿el navegador tiene WebGL?)";
  }
}
void arrancar();
