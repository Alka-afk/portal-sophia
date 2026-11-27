/**
 * Controles: teclado, pantalla táctil (joystick + botones) y control de consola (Gamepad API).
 * Todo se junta en un solo objeto `Mandos` por cuadro.
 *
 *   Moverse   WASD / flechas · joystick · palanca izquierda
 *   Saltar    Espacio / K     · botón ⤒   · A (Xbox) / ✕ (PlayStation)
 *   Golpe     J / X / clic    · botón ✊  · X (Xbox) / ☐   (mantener = cargar giro)
 *   Agacharse Shift / C / L   · botón ⤓   · B / ◯ o gatillos
 */
export interface Mandos {
  /** −1 izquierda … 1 derecha */
  x: number;
  /** −1 hacia el fondo (arriba en pantalla) … 1 hacia la cámara */
  z: number;
  salto: boolean;
  golpe: boolean;
  agacha: boolean;
  pausa: boolean;
}

const TECLAS_SALTO = new Set(["Space", "KeyK"]);
const TECLAS_GOLPE = new Set(["KeyJ", "KeyX"]);
const TECLAS_AGACHA = new Set(["ShiftLeft", "ShiftRight", "KeyC", "KeyL"]);

export class Entrada {
  private teclas = new Set<string>();
  private raton = false;
  readonly tactil = { x: 0, z: 0, salto: false, golpe: false, agacha: false };
  /** Último tipo de control usado (para mostrar las ayudas que corresponden). */
  ultimo: "teclado" | "tactil" | "mando" = "teclado";
  alCambiarControl?: (c: Entrada["ultimo"]) => void;
  private quitar: () => void;

  constructor(objetivo: HTMLElement) {
    const abajo = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
      this.teclas.add(e.code);
      this.usar("teclado");
    };
    const arriba = (e: KeyboardEvent) => this.teclas.delete(e.code);
    const blur = () => {
      this.teclas.clear();
      this.raton = false;
    };
    const rAbajo = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button === 0) {
        this.raton = true;
        this.usar("teclado");
      }
    };
    const rArriba = () => (this.raton = false);
    window.addEventListener("keydown", abajo);
    window.addEventListener("keyup", arriba);
    window.addEventListener("blur", blur);
    objetivo.addEventListener("pointerdown", rAbajo);
    window.addEventListener("pointerup", rArriba);
    this.quitar = () => {
      window.removeEventListener("keydown", abajo);
      window.removeEventListener("keyup", arriba);
      window.removeEventListener("blur", blur);
      objetivo.removeEventListener("pointerdown", rAbajo);
      window.removeEventListener("pointerup", rArriba);
    };
  }

  usar(c: Entrada["ultimo"]) {
    if (this.ultimo !== c) {
      this.ultimo = c;
      this.alCambiarControl?.(c);
    }
  }

  private algun(set: Set<string>) {
    for (const k of set) if (this.teclas.has(k)) return true;
    return false;
  }

  leer(): Mandos {
    const t = this.teclas;
    let x = (t.has("KeyD") || t.has("ArrowRight") ? 1 : 0) - (t.has("KeyA") || t.has("ArrowLeft") ? 1 : 0);
    let z = (t.has("KeyS") || t.has("ArrowDown") ? 1 : 0) - (t.has("KeyW") || t.has("ArrowUp") ? 1 : 0);
    let salto = this.algun(TECLAS_SALTO);
    let golpe = this.algun(TECLAS_GOLPE) || this.raton;
    let agacha = this.algun(TECLAS_AGACHA);
    const pausa = t.has("Escape") || t.has("KeyP");

    // táctil
    const tc = this.tactil;
    if (Math.abs(tc.x) + Math.abs(tc.z) > 0.05) (x = tc.x), (z = tc.z);
    salto ||= tc.salto;
    golpe ||= tc.golpe;
    agacha ||= tc.agacha;

    // control de consola
    const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const ax = p.axes[0] ?? 0,
        az = p.axes[1] ?? 0;
      const zona = 0.18;
      const b = (i: number) => !!p.buttons[i]?.pressed;
      if (Math.hypot(ax, az) > zona) {
        x = ax;
        z = az;
        this.usar("mando");
      }
      if (b(12)) z = -1;
      if (b(13)) z = 1;
      if (b(14)) x = -1;
      if (b(15)) x = 1;
      if (b(0) || b(2) || b(1) || b(6) || b(7)) this.usar("mando");
      salto ||= b(0);
      golpe ||= b(2) || b(3);
      agacha ||= b(1) || b(6) || b(7) || b(4) || b(5);
      if (b(9)) return { x, z, salto, golpe, agacha, pausa: true };
    }
    const m = Math.hypot(x, z);
    if (m > 1) (x /= m), (z /= m);
    return { x, z, salto, golpe, agacha, pausa };
  }

  destruir() {
    this.quitar();
  }
}
