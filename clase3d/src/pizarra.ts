/**
 * Lo que se ve en la pizarra (HTML real dentro de la escena 3D):
 *  - portada de la clase,
 *  - "dibujando…" mientras la IA arma el esquema,
 *  - el esquema, que aparece pieza por pieza AL RITMO DE LA VOZ (cada parte cuando Cinnabot la nombra),
 *  - imágenes reales (Wikimedia Commons) con su pie.
 */
import { piezasEsquema, sincronizarEsquema, limpiarEsquema, type EsquemaData } from "../../src/shared/esquema";
import { searchImages } from "../../src/lib/imageSearch";

const COLORES = ["#7c3aed", "#0ea5e9", "#ec4899", "#10b981", "#f59e0b", "#6366f1"];
const esc = (t: string) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export class Pizarra {
  private esquema: EsquemaData | null = null;
  private piezas: string[] = [];
  private ver = 0;
  private foco = -1;
  private imagen: { query: string; caption: string } | null = null;
  private zonaEsq: HTMLDivElement;
  private zonaImg: HTMLDivElement;

  constructor(private el: HTMLElement) {
    el.innerHTML = `<div class="pz-cuadricula"></div><div class="pz-contenido"><div class="pz-esq"></div><div class="pz-img"></div></div>`;
    this.zonaEsq = el.querySelector(".pz-esq")!;
    this.zonaImg = el.querySelector(".pz-img")!;
  }

  get tieneAlgo() {
    return !!(this.esquema || this.imagen || this.el.classList.contains("dibujando"));
  }

  portada(materia: string, tema: string) {
    this.limpiar();
    this.zonaEsq.innerHTML = `<div class="pz-portada"><p class="pz-materia">${esc(materia)}</p><h1>${esc(tema)}</h1><p class="pz-sub">Clase con Cinnabot 🌸</p></div>`;
  }

  /** El plan de la clase, con la sección actual marcada (las anteriores con ✓). */
  plan(titulo: string, secciones: string[], actual = -1) {
    this.limpiar();
    this.el.classList.add("con-esq");
    this.zonaEsq.innerHTML = `<div class="pz-plan"><p class="pz-materia">🎓 Clase</p><h2>${esc(titulo)}</h2><ol>${secciones
      .map((t, i) => `<li class="${i < actual ? "hecha" : i === actual ? "ahora" : ""}" style="--i:${i}">${esc(t)}</li>`)
      .join("")}</ol></div>`;
  }
  /** Tarjeta grande con el título de la sección que empieza. */
  seccion(n: number, total: number, titulo: string, objetivo = "") {
    this.limpiar();
    this.el.classList.add("con-esq");
    this.zonaEsq.innerHTML = `<div class="pz-portada"><p class="pz-materia">Parte ${n} de ${total}</p><h1>${esc(titulo)}</h1>${objetivo ? `<p class="pz-sub">${esc(objetivo)}</p>` : ""}</div>`;
  }

  limpiar() {
    this.esquema = null;
    this.piezas = [];
    this.imagen = null;
    this.ver = 0;
    this.foco = -1;
    this.el.classList.remove("dibujando", "con-img", "con-esq");
    this.zonaEsq.innerHTML = "";
    this.zonaImg.innerHTML = "";
  }

  /** Mientras la IA arma el esquema: un lápiz que bocetea. */
  dibujando(tema: string) {
    if (this.esquema) return;
    this.el.classList.add("dibujando", "con-esq");
    this.zonaEsq.innerHTML = `<div class="pz-boceto"><svg viewBox="0 0 220 120">${[0, 1, 2]
      .map((i) => `<rect x="${12 + i * 70}" y="${i === 1 ? 14 : 34}" width="56" height="40" rx="9" style="stroke:${COLORES[i]};animation-delay:${i * 0.35}s"/>`)
      .join("")}<path d="M30 96 C 80 80, 140 112, 196 92"/><text class="lapiz" x="20" y="80">✏️</text></svg><p>Dibujando el esquema${tema ? ` de ${esc(tema)}` : ""}…</p></div>`;
  }

  /** Muestra el esquema. Con `sincronizado`, las piezas esperan a que Cinnabot las nombre. */
  mostrarEsquema(e: any, sincronizado = true) {
    const es = limpiarEsquema(e);
    if (!es) return;
    this.esquema = es;
    this.piezas = piezasEsquema(es);
    this.ver = sincronizado ? 0 : this.piezas.length;
    this.foco = -1;
    this.el.classList.remove("dibujando");
    this.el.classList.add("con-esq");
    const flujo = es.flujo || [];
    const bloques = es.bloques || [];
    let i = 0;
    const pasos = flujo
      .map((p, k) => `${k ? `<svg class="pz-flecha" data-pieza="${i}" viewBox="0 0 40 20"><path d="M2 10 H32 M24 3 L33 10 L24 17"/></svg>` : ""}<div class="pz-paso pieza" data-pieza="${i++}">${esc(p)}<i class="brillos"></i></div>`)
      .join("");
    const cajas = bloques
      .map((b, k) => `<div class="pz-caja pieza" data-pieza="${i++}" style="--c:${COLORES[k % COLORES.length]}"><b>${esc(b.titulo || "")}</b><ul>${(b.puntos || []).map((p, j) => `<li style="--j:${j}">${esc(p)}</li>`).join("")}</ul><i class="brillos"></i></div>`)
      .join("");
    const nota = es.nota ? `<p class="pz-nota pieza" data-pieza="${i++}">💡 ${esc(es.nota)}</p>` : "";
    this.zonaEsq.innerHTML = `<div class="pz-ajuste"><h2 class="pz-titulo">${esc(es.titulo || "Esquema")}</h2>${pasos ? `<div class="pz-flujo">${pasos}</div>` : ""}${cajas ? `<div class="pz-cajas n${Math.min(bloques.length, 4)}">${cajas}</div>` : ""}${nota}</div>`;
    this.pintar();
    this.ajustar();
  }

  /** Achica el esquema si no cabe en la pizarra (las piezas ocultas ya ocupan su lugar, así no salta después). */
  ajustar() {
    const a = this.zonaEsq.querySelector<HTMLElement>(".pz-ajuste");
    if (!a) return;
    requestAnimationFrame(() => {
      a.style.zoom = "1";
      const alto = this.zonaEsq.clientHeight;
      const ancho = this.zonaEsq.clientWidth;
      const k = Math.min(1, alto / Math.max(1, a.scrollHeight), ancho / Math.max(1, a.scrollWidth));
      a.style.zoom = String(Math.max(0.5, k * 0.98));
    });
  }

  /** Lo que Cinnabot ya dijo → qué piezas se ven y cuál resaltar. */
  sincronizar(dicho: string, parte: number, total: number, ultimo: string) {
    if (!this.esquema) return;
    const r = sincronizarEsquema(this.piezas, dicho, parte, total, ultimo, { ya: this.ver, nota: !!this.esquema.nota });
    this.ver = r.ver;
    this.foco = r.foco;
    this.pintar();
  }
  /** Avanza una pieza (cuando habla y no nombra nada por un rato). */
  avanzar() {
    if (!this.esquema) return;
    const max = this.piezas.length - (this.esquema.nota ? 1 : 0);
    if (this.ver < max) {
      this.ver++;
      this.pintar();
    }
  }
  completar() {
    if (!this.esquema) return;
    this.ver = this.piezas.length;
    this.foco = -1;
    this.pintar();
  }
  /** Índice de la pieza resaltada (para que Cinnabot la señale). */
  get piezaFoco() {
    return this.foco;
  }

  private pintar() {
    this.zonaEsq.querySelectorAll<HTMLElement>("[data-pieza]").forEach((n) => {
      const i = Number(n.dataset.pieza);
      n.classList.toggle("visible", i < this.ver);
      n.classList.toggle("foco", i === this.foco);
    });
  }

  async mostrarImagen(img: { query: string; caption: string }) {
    if (!img?.query) return;
    this.imagen = img;
    this.el.classList.add("con-img");
    this.ajustar();
    this.zonaImg.innerHTML = `<figure class="pz-foto cargando"><div class="pz-foto-marco"></div><figcaption>${esc(img.caption || "")}</figcaption></figure>`;
    const r = await searchImages(img.query, 3);
    if (this.imagen !== img) return;
    const f = r[0];
    const fig = this.zonaImg.querySelector("figure")!;
    if (!f) {
      fig.classList.remove("cargando");
      fig.querySelector(".pz-foto-marco")!.innerHTML = `<p class="pz-sin">No encontré una buena imagen de «${esc(img.caption || img.query)}».</p>`;
      return;
    }
    const im = new Image();
    im.src = f.thumb;
    im.alt = img.caption || f.title;
    im.onload = () => fig.classList.remove("cargando");
    fig.querySelector(".pz-foto-marco")!.appendChild(im);
    fig.insertAdjacentHTML("beforeend", `<small>${esc(f.author || "Wikimedia Commons")}${f.license ? ` · ${esc(f.license)}` : ""}</small>`);
  }
}
