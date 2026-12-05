/**
 * Sonidos sintetizados con Web Audio (sin archivos): saltos, monedas, golpes, cristales… y una musiquita
 * suave en bucle. Todo se crea al primer toque/tecla (los navegadores no dejan sonar antes).
 */
import { CANCIONES, Orquesta, type NombreCancion } from "./musica";

type Onda = OscillatorType;
const VOL_MUSICA = 0.55;
export type { NombreCancion };

export type NombreSonido =
  | "salto"
  | "canonCarga"
  | "canon"
  | "combo"
  | "nota"
  | "error"
  | "salto2"
  | "salto3"
  | "moneda"
  | "golpe"
  | "giro"
  | "pisoton"
  | "bomba"
  | "herido"
  | "cristal"
  | "jaula"
  | "rescate"
  | "rebote"
  | "bandera"
  | "caja"
  | "corazon"
  | "planeo"
  | "jefeGolpe"
  | "trueno"
  | "caida"
  | "derrape"
  | "bostezo"
  | "paso"
  | "aterriza"
  | "zap"
  | "resorte"
  | "pared"
  | "cornisa"
  | "mecha"
  | "explosion"
  | "roca"
  | "rocaRota"
  | "retumbo"
  | "mision";

export class Sonido {
  private ctx: AudioContext | null = null;
  private maestro: GainNode | null = null;
  private musicaGain: GainNode | null = null;
  private ruido: AudioBuffer | null = null;
  private musicaTimer = 0;
  private compas = 0;
  private actual: NombreCancion = "cinnaria";
  private orquesta: Orquesta | null = null;
  private proximo = 0;
  silencio = false;
  musica = true;

  /** Llamar desde un gesto de la persona (clic o tecla). */
  activar() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.maestro = this.ctx.createGain();
    this.maestro.gain.value = this.silencio ? 0 : 0.55;
    this.maestro.connect(this.ctx.destination);
    this.musicaGain = this.ctx.createGain();
    this.musicaGain.gain.value = this.musica ? VOL_MUSICA : 0;
    this.musicaGain.connect(this.maestro);
    const n = this.ctx.sampleRate * 0.5;
    this.ruido = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = this.ruido.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.proximo = this.ctx.currentTime + 0.1;
    this.orquesta = new Orquesta(this.ctx, this.musicaGain);
    void this.orquesta.cargar("./").then(() => this.ctx && (this.proximo = this.ctx.currentTime + 0.15));
    this.musicaTimer = window.setInterval(() => this.programarMusica(), 100);
  }

  /** En la pausa todo el sonido se detiene (y vuelve al seguir). */
  pausar(p: boolean) {
    if (!this.ctx) return;
    if (p) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  alternarSilencio() {
    this.silencio = !this.silencio;
    if (this.maestro) this.maestro.gain.value = this.silencio ? 0 : 0.55;
    return this.silencio;
  }
  alternarMusica() {
    this.musica = !this.musica;
    if (this.musicaGain) this.musicaGain.gain.value = this.musica ? VOL_MUSICA : 0;
    return this.musica;
  }

  private tono(f0: number, f1: number, dur: number, onda: Onda = "square", vol = 0.25, retraso = 0, destino?: AudioNode) {
    const c = this.ctx;
    if (!c || !this.maestro) return;
    const t = c.currentTime + retraso;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = onda;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(destino ?? this.maestro);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  private chasquido(dur: number, vol = 0.3, filtro = 1200, retraso = 0, destino?: AudioNode) {
    const c = this.ctx;
    if (!c || !this.maestro || !this.ruido) return;
    const t = c.currentTime + retraso;
    const s = c.createBufferSource();
    s.buffer = this.ruido;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(filtro, t);
    f.frequency.exponentialRampToValueAtTime(80, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(destino ?? this.maestro);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  /** `k` sube o baja el tono (monedas en racha, combos). */
  tocar(n: NombreSonido, k = 1) {
    if (!this.ctx) return;
    switch (n) {
      case "canonCarga":
        this.tono(160, 520, 0.42, "sawtooth", 0.05);
        return this.tono(240, 780, 0.42, "triangle", 0.08);
      case "canon":
        this.tono(110, 38, 0.5, "sine", 0.55);
        this.chasquido(0.4, 0.4, 2200);
        this.tono(600, 1800, 0.35, "triangle", 0.08, 0.05);
        return this.tono(900, 2400, 0.3, "sine", 0.05, 0.12);
      case "nota":
        this.tono(523 * k, 523 * k, 0.35, "triangle", 0.2);
        return this.tono(1046 * k, 1046 * k, 0.25, "sine", 0.08, 0.02);
      case "error":
        this.tono(220, 150, 0.25, "square", 0.12);
        return this.tono(200, 120, 0.3, "square", 0.1, 0.12);
      case "combo":
        [0, 4, 7, 12].forEach((s, i) => this.tono(523 * k * 2 ** (s / 12), 523 * k * 2 ** (s / 12), 0.14, "square", 0.08, i * 0.05));
        return;
      case "salto":
        return this.tono(330, 720, 0.16, "square", 0.12);
      case "salto2":
        return this.tono(400, 900, 0.18, "square", 0.12);
      case "salto3":
        this.tono(460, 1100, 0.22, "square", 0.12);
        return this.tono(700, 1500, 0.2, "triangle", 0.1, 0.08);
      case "moneda":
        this.tono(988 * k, 988 * k, 0.07, "square", 0.09);
        return this.tono(1319 * k, 1319 * k, 0.22, "square", 0.09, 0.07);
      case "golpe":
        this.chasquido(0.09, 0.25, 2600);
        return this.tono(220, 90, 0.08, "triangle", 0.18);
      case "giro":
        return this.tono(300, 1200, 0.35, "sawtooth", 0.06);
      case "pisoton":
        this.tono(600, 160, 0.14, "square", 0.14);
        return this.chasquido(0.12, 0.2, 900);
      case "bomba":
        this.tono(140, 40, 0.35, "sine", 0.5);
        return this.chasquido(0.35, 0.35, 700);
      case "herido":
        this.tono(520, 140, 0.32, "square", 0.14);
        return this.tono(500, 130, 0.32, "sawtooth", 0.06, 0.03);
      case "cristal":
        [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tono(f, f, 0.32, "triangle", 0.16, i * 0.09));
        return this.tono(2349, 2349, 0.7, "sine", 0.12, 0.45);
      case "jaula":
        this.chasquido(0.06, 0.25, 4000);
        return this.tono(1800, 1200, 0.08, "square", 0.06);
      case "rescate":
        [523, 659, 784, 1047].forEach((f, i) => this.tono(f, f, 0.22, "square", 0.1, i * 0.1));
        return;
      case "rebote":
        return this.tono(200, 900, 0.3, "sine", 0.3);
      case "bandera":
        [659, 784, 988, 1319].forEach((f, i) => this.tono(f, f, 0.16, "triangle", 0.14, i * 0.07));
        return;
      case "caja":
        this.chasquido(0.18, 0.3, 1800);
        return this.tono(320, 120, 0.12, "triangle", 0.12);
      case "corazon":
        this.tono(660, 660, 0.1, "sine", 0.18);
        return this.tono(880, 880, 0.25, "sine", 0.18, 0.1);
      case "planeo":
        return this.tono(180, 240, 0.12, "sawtooth", 0.025);
      case "jefeGolpe":
        this.tono(180, 60, 0.4, "square", 0.22);
        return this.chasquido(0.3, 0.3, 1500);
      case "trueno":
        this.chasquido(0.9, 0.4, 500);
        return this.tono(70, 35, 0.8, "sine", 0.35);
      case "caida":
        return this.tono(700, 120, 0.6, "triangle", 0.15);
      case "derrape":
        return this.chasquido(0.25, 0.18, 3000);
      case "bostezo":
        this.tono(520, 300, 0.5, "sine", 0.08);
        return this.tono(300, 420, 0.4, "sine", 0.06, 0.45);
      case "paso":
        return this.chasquido(0.04, 0.05, 1600);
      case "aterriza":
        return this.chasquido(0.08, 0.12, 900);
      case "resorte":
        this.tono(180, 900, 0.22, "sawtooth", 0.07);
        return this.tono(900, 400, 0.15, "triangle", 0.08, 0.18);
      case "zap":
        this.tono(1200, 300, 0.25, "sawtooth", 0.07);
        return this.chasquido(0.2, 0.12, 5000);
      case "pared":
        // roce contra la pared
        return this.chasquido(0.32, 0.08, 2400);
      case "cornisa":
        this.chasquido(0.05, 0.14, 1400);
        return this.tono(420, 520, 0.1, "triangle", 0.1);
      case "mecha":
        // el pitido de la cuenta de la caja TNT (k sube con cada número)
        return this.tono(880 * k, 880 * k, 0.09, "square", 0.08);
      case "explosion":
        this.chasquido(0.9, 0.55, 2200);
        this.tono(120, 30, 0.7, "sine", 0.45);
        return this.tono(300, 60, 0.35, "square", 0.12);
      case "roca":
        this.chasquido(0.12, 0.28, 1300);
        return this.tono(180 * k, 90 * k, 0.12, "triangle", 0.14);
      case "rocaRota":
        this.chasquido(0.5, 0.4, 1600);
        this.tono(140, 50, 0.4, "sine", 0.3);
        [988, 1319, 1568].forEach((f, i) => this.tono(f, f, 0.14, "triangle", 0.08, 0.12 + i * 0.06));
        return;
      case "retumbo":
        this.chasquido(1.1, 0.22, 380);
        return this.tono(55, 40, 1, "sine", 0.25);
      case "mision":
        [784, 988, 1175, 1568].forEach((f, i) => this.tono(f, f, 0.18, "triangle", 0.13, i * 0.08));
        return;
    }
  }

  /* ---- música: la orquesta de muestras (ver musica.ts) ---- */
  /** Cambia de canción con un fundido corto. */
  cancion(c: NombreCancion) {
    if (c === this.actual) return;
    const c0 = this.ctx;
    this.actual = c;
    if (!c0 || !this.musicaGain) return;
    const t = c0.currentTime;
    const g = this.musicaGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + 0.4);
    g.linearRampToValueAtTime(this.musica ? VOL_MUSICA : 0, t + 0.9);
    this.compas = 0;
    this.proximo = t + 0.45;
  }

  private programarMusica() {
    const c = this.ctx;
    const o = this.orquesta;
    if (!c || !o?.listo || this.actual === "silencio") return;
    const cancion = CANCIONES[this.actual];
    const negra = 60 / cancion.bpm;
    if (this.proximo < c.currentTime) this.proximo = c.currentTime + 0.1;
    while (this.proximo < c.currentTime + 0.6) {
      if (!cancion.bucle && this.compas >= cancion.compases) return;
      cancion.compas({ o, t0: this.proximo, negra, c: this.compas % cancion.compases, vuelta: Math.floor(this.compas / cancion.compases) });
      this.compas++;
      this.proximo += negra * (cancion.tiempos ?? 4);
    }
  }

  destruir() {
    clearInterval(this.musicaTimer);
    void this.ctx?.close();
    this.ctx = null;
  }
}
