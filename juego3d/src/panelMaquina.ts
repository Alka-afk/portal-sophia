/**
 * La interfaz de la pantalla de la Máquina de la Suerte (pantallaGarra.ts), encima de la vista de la
 * máquina, como en los juegos de garra de celular:
 *  - arriba: la colección (cuántos premios distintos), el reloj del tiro, los cristales, las fichas y salir;
 *  - abajo a la izquierda: una palanca grande (se arrastra con el dedo o el mouse; también WASD/flechas);
 *  - abajo a la derecha: el botón grande (¡JUGAR! con una ficha, ¡AGARRA! mientras se mueve la garra);
 *  - abajo al centro: canjear 6 cristales por una ficha, y ver la colección;
 *  - la tarjeta del premio y el álbum.
 * Lo arma con el DOM dentro de #juego.
 */
import { CRISTALES_POR_FICHA, PREMIOS, RAREZAS, type Billetera, type Premio } from "./canje";
import type { FaseGarra } from "./pantallaGarra";

export interface AccionesPanel {
  canjear(): void;
  /** El botón grande en reposo: gastar una ficha y empezar un tiro. */
  jugar(): void;
  salir(): void;
  /** Se cerró la tarjeta del premio. */
  cerrarPremio(): void;
}

const html = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export class PanelMaquina {
  private raiz: HTMLDivElement;
  private premioEl: HTMLDivElement;
  private coleccionEl: HTMLDivElement;
  private abierto = false;
  private ultimo = "";
  private el: Record<string, HTMLElement> = {};
  /** La palanca de la pantalla (−1…1; z positivo = hacia abajo en la pantalla, hacia la cámara). */
  readonly palanca = { x: 0, z: 0 };
  /** Se apretó el botón grande mientras se mueve la garra (Juego lo consume). */
  private apretado = false;
  private timerMensaje = 0;

  constructor(
    padre: HTMLElement,
    private b: Billetera,
    private acc: AccionesPanel,
  ) {
    const r = document.createElement("div");
    r.id = "garra";
    r.className = "oculto";
    r.innerHTML = `
      <div class="g-arriba">
        <button class="g-pildora g-album" data-accion="coleccion" title="Tu colección">📒 <b data-el="album"></b></button>
        <div class="g-pildora g-reloj oculto" data-el="reloj">⏱ <b data-el="seg"></b></div>
        <div class="g-derecha">
          <div class="g-pildora" title="Cristales">💎 <b data-el="cristales"></b></div>
          <div class="g-pildora" title="Fichas">🪙 <b data-el="fichas"></b></div>
          <button class="g-salir" data-accion="salir" title="Salir (Shift)">✕</button>
        </div>
      </div>
      <div class="g-mensaje oculto" data-el="mensaje"></div>
      <div class="g-abajo">
        <div class="g-palanca" data-el="palanca"><div class="g-base"></div><div class="g-bola" data-el="bola"></div></div>
        <div class="g-centro">
          <div class="g-ayuda" data-el="ayuda"></div>
          <div class="g-fila">
            <button class="g-chico" data-accion="canjear" data-el="canjear">Canjear ${CRISTALES_POR_FICHA} 💎 → 1 🪙</button>
          </div>
        </div>
        <button class="g-boton" data-accion="grande" data-el="grande"><span data-el="grandeTexto"></span><small data-el="grandeSub"></small></button>
      </div>`;
    for (const e of r.querySelectorAll<HTMLElement>("[data-el]")) this.el[e.dataset.el!] = e;
    this.raiz = r;
    this.premioEl = document.createElement("div");
    this.premioEl.className = "pantalla transparente oculto g-pantalla";
    this.coleccionEl = document.createElement("div");
    this.coleccionEl.className = "pantalla oculto g-pantalla";
    padre.append(r, this.premioEl, this.coleccionEl);
    r.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest("button");
      if (!btn || btn.hasAttribute("disabled")) return;
      const que = btn.dataset.accion;
      if (que === "canjear") this.acc.canjear();
      else if (que === "salir") this.acc.salir();
      else if (que === "coleccion") this.verColeccion();
    });
    // el botón grande responde al apretar (no al soltar), como un botón de máquina
    this.el.grande.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (this.el.grande.hasAttribute("disabled")) return;
      this.el.grande.classList.add("apretado");
      if (this.fase === "libre") this.acc.jugar();
      else this.apretado = true;
    });
    const soltarGrande = () => this.el.grande.classList.remove("apretado");
    this.el.grande.addEventListener("pointerup", soltarGrande);
    this.el.grande.addEventListener("pointerleave", soltarGrande);
    this.armarPalanca();
  }

  private fase: FaseGarra = "libre";

  /** La palanca: se arrastra la bola dentro de la base. */
  private armarPalanca() {
    const p = this.el.palanca,
      bola = this.el.bola;
    let id = -1;
    const mover = (e: PointerEvent) => {
      const r = p.getBoundingClientRect();
      const cx = r.left + r.width / 2,
        cy = r.top + r.height / 2;
      const max = r.width * 0.32;
      let dx = e.clientX - cx,
        dy = e.clientY - cy;
      const l = Math.hypot(dx, dy);
      if (l > max) {
        dx *= max / l;
        dy *= max / l;
      }
      bola.style.transform = `translate(${dx}px, ${dy}px)`;
      this.palanca.x = dx / max;
      this.palanca.z = dy / max;
    };
    const soltar = () => {
      id = -1;
      bola.style.transform = "";
      this.palanca.x = this.palanca.z = 0;
      p.classList.remove("activa");
    };
    p.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      id = e.pointerId;
      p.setPointerCapture(e.pointerId);
      p.classList.add("activa");
      mover(e);
    });
    p.addEventListener("pointermove", (e) => e.pointerId === id && mover(e));
    p.addEventListener("pointerup", (e) => e.pointerId === id && soltar());
    p.addEventListener("pointercancel", soltar);
  }

  /** ¿Se apretó el botón grande? (una vez por apretón) */
  consumirBoton() {
    const a = this.apretado;
    this.apretado = false;
    return a;
  }

  get visible() {
    return this.abierto;
  }
  /** ¿Hay una tarjeta encima (premio o colección)? Mientras tanto la máquina no recibe mandos. */
  get tapado() {
    return !this.premioEl.classList.contains("oculto") || !this.coleccionEl.classList.contains("oculto");
  }

  mostrar() {
    this.abierto = true;
    this.raiz.classList.remove("oculto");
    this.ultimo = "";
  }
  ocultar() {
    this.abierto = false;
    this.raiz.classList.add("oculto");
    this.coleccionEl.classList.add("oculto");
    this.premioEl.classList.add("oculto");
    this.palanca.x = this.palanca.z = 0;
  }

  /** Un mensaje grande al centro (se va solo). */
  mensaje(texto: string, sub = "") {
    const m = this.el.mensaje;
    m.innerHTML = `${html(texto)}${sub ? `<small>${html(sub)}</small>` : ""}`;
    m.classList.remove("oculto");
    m.style.animation = "none";
    void m.offsetWidth;
    m.style.animation = "";
    clearTimeout(this.timerMensaje);
    this.timerMensaje = window.setTimeout(() => m.classList.add("oculto"), 2400);
  }

  /** Cada cuadro (solo cambia lo que cambió). */
  actualizar(fase: FaseGarra, resta: number, tactil: boolean) {
    if (!this.abierto) return;
    this.fase = fase;
    const b = this.b;
    const clave = `${fase}|${Math.ceil(resta)}|${b.cristales}|${b.fichas}|${b.distintos}|${tactil}`;
    if (clave === this.ultimo) return;
    this.ultimo = clave;
    this.el.album.textContent = `${b.distintos}/${PREMIOS.length}`;
    this.el.cristales.textContent = String(b.cristales);
    this.el.fichas.textContent = String(b.fichas);
    const mueve = fase === "mueve";
    this.el.reloj.classList.toggle("oculto", !mueve);
    const seg = Math.max(0, Math.ceil(resta));
    this.el.seg.textContent = `0:${String(seg).padStart(2, "0")}`;
    this.el.reloj.classList.toggle("apurado", mueve && seg <= 5);
    const canjear = this.el.canjear;
    canjear.toggleAttribute("disabled", b.cristales < CRISTALES_POR_FICHA || fase !== "libre");
    canjear.classList.toggle("oculto", fase !== "libre");
    const g = this.el.grande;
    let texto = "",
      sub = "",
      activo = false;
    if (fase === "libre") {
      activo = b.fichas > 0;
      texto = "¡JUGAR!";
      sub = b.fichas > 0 ? "1 🪙" : "sin fichas";
    } else if (mueve) {
      activo = true;
      texto = "¡AGARRA!";
    } else texto = fase === "premio" ? "¡PREMIO!" : "…";
    this.el.grandeTexto.textContent = texto;
    this.el.grandeSub.textContent = sub;
    g.toggleAttribute("disabled", !activo);
    g.classList.toggle("listo", activo);
    this.el.palanca.classList.toggle("apagada", !mueve);
    // la ayuda
    let ayuda = "";
    if (fase === "libre")
      ayuda =
        b.fichas > 0
          ? `¡Tienes ${b.fichas === 1 ? "una ficha" : `${b.fichas} fichas`}! ${tactil ? "Toca ¡JUGAR!" : "Espacio = jugar"}`
          : b.cristales >= CRISTALES_POR_FICHA
            ? `Canjea ${CRISTALES_POR_FICHA} cristales por una ficha`
            : `Cada ${CRISTALES_POR_FICHA} cristales, una ficha · te faltan ${b.faltan}`;
    else if (mueve) ayuda = tactil ? "Mueve la palanca y toca ¡AGARRA!" : "WASD / flechas = mover · Espacio = ¡agarra!";
    else if (fase === "baja" || fase === "cierra") ayuda = "Bajando…";
    else if (fase === "sube" || fase === "vuelve" || fase === "suelta") ayuda = "¿La tendrá?…";
    else ayuda = "¡Una esfera!";
    this.el.ayuda.textContent = ayuda;
  }

  /** La tarjeta del premio. */
  premio(p: Premio, r: { nuevo: boolean; devuelve: number }) {
    const rz = RAREZAS[p.rareza];
    this.premioEl.innerHTML = `
      <div class="panel g-premio ${p.rareza}">
        <div class="g-rareza" style="background:${rz.css}">${rz.nombre}</div>
        <div class="g-icono">${p.icono}</div>
        <h2>${html(p.nombre)}</h2>
        <p>${html(p.texto)}</p>
        <p class="g-nuevo">${r.nuevo ? "¡Nuevo en tu colección!" : `Repetido: te devuelve ${r.devuelve} 💎`}</p>
        <button class="boton">¡Genial!</button>
      </div>`;
    this.premioEl.classList.remove("oculto");
    const ok = this.premioEl.querySelector("button")!;
    ok.onclick = () => this.cerrarPremio();
    setTimeout(() => ok.focus(), 50);
  }
  /** Cierra la tarjeta del premio (botón, Espacio o Enter). */
  cerrarPremio() {
    if (this.premioEl.classList.contains("oculto")) return;
    this.premioEl.classList.add("oculto");
    this.ultimo = "";
    this.acc.cerrarPremio();
  }
  get conPremio() {
    return !this.premioEl.classList.contains("oculto");
  }

  /** El álbum: los que tienes y los que faltan (con «?»). */
  verColeccion() {
    const b = this.b;
    const fichas = PREMIOS.map((p) => {
      const n = b.cuantos(p.id);
      const rz = RAREZAS[p.rareza];
      return n > 0
        ? `<div class="g-fig si" style="--c:${rz.css}" title="${html(p.texto)}"><span class="g-fig-icono">${p.icono}</span><b>${html(p.nombre)}</b><small>${rz.nombre}${n > 1 ? ` · x${n}` : ""}</small></div>`
        : `<div class="g-fig" style="--c:${rz.css}"><span class="g-fig-icono">?</span><b>???</b><small>${rz.nombre}</small></div>`;
    }).join("");
    this.coleccionEl.innerHTML = `
      <div class="panel ancho">
        <h2>Tu colección</h2>
        <p class="g-nota">${b.distintos} de ${PREMIOS.length} · ${b.tiros} tiros</p>
        <div class="g-album-grilla">${fichas}</div>
        <button class="boton">Cerrar</button>
      </div>`;
    this.coleccionEl.classList.remove("oculto");
    this.coleccionEl.querySelector("button")!.onclick = () => this.cerrarColeccion();
  }
  cerrarColeccion() {
    this.coleccionEl.classList.add("oculto");
    this.ultimo = "";
  }
  get conColeccion() {
    return !this.coleccionEl.classList.contains("oculto");
  }
}
