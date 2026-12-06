/**
 * La cámara libre de Cinnaria (desde el PR #66): en la ciudad la cámara se gira, se inclina y se acerca
 * como quieras, y Cinnabot camina hacia donde mira la cámara.
 *  - Mouse: arrastrar con el botón derecho (o con el del medio) gira e inclina; la rueda acerca y aleja.
 *  - Teclado: Q y R giran; Z y X acercan y alejan.
 *  - Táctil: arrastrar un dedo por la pantalla (fuera de los botones) gira e inclina; pellizcar acerca.
 *  - Control: la palanca derecha gira e inclina.
 */
export class CamaraLibre {
  /** Giro alrededor de Cinnabot (radianes; 0 = mirando hacia −z). */
  yaw = 0;
  /** Inclinación (radianes sobre el horizonte). */
  pitch = 0.42;
  /** Distancia a Cinnabot (metros). */
  dist = 11;
  /** Segundos desde que se tocó la cámara (para no pelear con el jugador). */
  quieta = 99;
  private teclas = new Set<string>();
  private dedos = new Map<number, { x: number; y: number }>();
  private pellizco = 0;
  private quitar: () => void;
  static readonly PITCH_MIN = 0.12;
  static readonly PITCH_MAX = 1.25;
  static readonly DIST_MIN = 4.5;
  static readonly DIST_MAX = 26;

  constructor(lienzo: HTMLElement) {
    let arrastra = false;
    let ultimo = { x: 0, y: 0 };
    const girar = (dx: number, dy: number, k: number) => {
      this.yaw -= dx * k;
      this.pitch = Math.min(CamaraLibre.PITCH_MAX, Math.max(CamaraLibre.PITCH_MIN, this.pitch + dy * k * 0.8));
      this.quieta = 0;
    };
    const abajo = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        if (e.button !== 2 && e.button !== 1) return;
        arrastra = true;
        ultimo = { x: e.clientX, y: e.clientY };
        lienzo.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
      // táctil: los dedos que tocan el lienzo (los botones táctiles están encima y no llegan aquí)
      this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.dedos.size === 2) {
        const [a, b] = [...this.dedos.values()];
        this.pellizco = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const mueve = (e: PointerEvent) => {
      if (e.pointerType === "mouse") {
        if (!arrastra) return;
        girar(e.clientX - ultimo.x, e.clientY - ultimo.y, 0.006);
        ultimo = { x: e.clientX, y: e.clientY };
        return;
      }
      const d = this.dedos.get(e.pointerId);
      if (!d) return;
      if (this.dedos.size === 1) girar(e.clientX - d.x, e.clientY - d.y, 0.008);
      d.x = e.clientX;
      d.y = e.clientY;
      if (this.dedos.size === 2) {
        const [a, b] = [...this.dedos.values()];
        const p = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pellizco > 0) this.acercar(this.pellizco / p);
        this.pellizco = p;
      }
    };
    const arriba = (e: PointerEvent) => {
      if (e.pointerType === "mouse") arrastra = false;
      this.dedos.delete(e.pointerId);
      if (this.dedos.size < 2) this.pellizco = 0;
    };
    const rueda = (e: WheelEvent) => {
      e.preventDefault();
      this.acercar(Math.exp(e.deltaY * 0.0012));
    };
    const menu = (e: Event) => e.preventDefault();
    const tecla = (e: KeyboardEvent) => (e.type === "keydown" ? this.teclas.add(e.code) : this.teclas.delete(e.code));
    lienzo.addEventListener("pointerdown", abajo);
    window.addEventListener("pointermove", mueve);
    window.addEventListener("pointerup", arriba);
    window.addEventListener("pointercancel", arriba);
    lienzo.addEventListener("wheel", rueda, { passive: false });
    lienzo.addEventListener("contextmenu", menu);
    window.addEventListener("keydown", tecla);
    window.addEventListener("keyup", tecla);
    this.quitar = () => {
      lienzo.removeEventListener("pointerdown", abajo);
      window.removeEventListener("pointermove", mueve);
      window.removeEventListener("pointerup", arriba);
      window.removeEventListener("pointercancel", arriba);
      lienzo.removeEventListener("wheel", rueda);
      lienzo.removeEventListener("contextmenu", menu);
      window.removeEventListener("keydown", tecla);
      window.removeEventListener("keyup", tecla);
    };
  }

  private acercar(k: number) {
    this.dist = Math.min(CamaraLibre.DIST_MAX, Math.max(CamaraLibre.DIST_MIN, this.dist * k));
    this.quieta = 0;
  }

  /** Cada cuadro: las teclas y la palanca derecha del control. */
  actualizar(dt: number) {
    this.quieta += dt;
    const t = this.teclas;
    const giro = (t.has("KeyQ") ? 1 : 0) - (t.has("KeyR") ? 1 : 0);
    if (giro) {
      this.yaw += giro * dt * 2.2;
      this.quieta = 0;
    }
    const zoom = (t.has("KeyX") ? 1 : 0) - (t.has("KeyZ") ? 1 : 0);
    if (zoom) this.acercar(Math.exp(zoom * dt * 1.4));
    const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const ax = p.axes[2] ?? 0,
        ay = p.axes[3] ?? 0;
      if (Math.hypot(ax, ay) > 0.2) {
        this.yaw -= ax * dt * 2.6;
        this.pitch = Math.min(CamaraLibre.PITCH_MAX, Math.max(CamaraLibre.PITCH_MIN, this.pitch + ay * dt * 1.6));
        this.quieta = 0;
      }
    }
  }

  destruir() {
    this.quitar();
  }
}
